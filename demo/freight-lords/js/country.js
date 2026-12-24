/* Starting a game, everything lying about on the map, what each week brings, and saving it all. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const D = FL.D, W = FL.W, R = FL.R, U = D.UNITS, clamp = FL.clamp;
    const N = W.w * W.h, FIVE = () => [null, null, null, null, null];
    const REGIONS = {east: [4, 5, 6, 7]};

    /* ================================================================ a new game */
    const maskFor = q => { if (!q.region) return null; const ok = REGIONS[q.region], m = new Uint8Array(N); for (let t = 0; t < N; t++) m[t] = W.state[t] ? ok.includes(W.state[t]) ? 1 : 0 : 1; return m; };
    const CAPITALS = ['MEL', 'SYD', 'BNE', 'ADL', 'PER', 'TSV', 'DRW', 'KGI', 'ROK', 'CBR', 'HBA', 'DBO'];

    FL.newGame = function (o) {
        W.build();
        const Q = D.SCENARIOS[o.scen], seed = (o.seed || Math.floor(Math.random() * 1e9)) >>> 0, level = o.level === undefined ? Q.level : o.level, L = D.LEVELS[level];
        const S = {v: 1, seed, rs: seed | 0, ids: 0, scen: o.scen, level, week: 1, turn: 0, month: D.MONTHS.findIndex(m => m.name === 'the Quiet'), players: [], places: {}, heroes: {}, objs: {}, pool: [], fuelPrice: 100, shortage: 0, closed: {}, news: [], pending: [], flags: {}, done: null, goal: Q.share || 101, holdFor: Q.hold || 4, last: Q.weeks || 0, stats: [], fog: [], mask: maskFor(Q), lost: null, tips: {}};
        W.places.forEach(p => { if (!S.mask || S.mask[p.t]) S.places[p.id] = {id: p.id, city: p.city, owner: -1, loyal: 60, built: {}, stock: {}, army: FIVE(), freight: [], price: 1, excl: 0, strike: 0, builtWk: 0, school: []}; });

        /* who starts where */
        const home = o.home && S.places[o.home] ? o.home : Q.home, homes = [home], rivals = (o.rivals || Q.rivals).slice();
        rivals.forEach(r => {
            let h = Q.homes && Q.homes[r] || D.RIVALS[r].home;
            if (homes.includes(h) || !S.places[h]) { const gap = c => Math.min(...homes.map(q => W.dist(q, c))); h = CAPITALS.filter(c => S.places[c] && !homes.includes(c)).sort((a, b) => Math.min(gap(b), 3200) + D.CITIES[b].size * 120 - Math.min(gap(a), 3200) - D.CITIES[a].size * 120)[0]; }
            homes.push(h);
        });
        const player = (i, d) => { const P = Object.assign({i, res: Object.assign({}, i ? {cash: Math.round(3200 * L.them), fuel: 30, parts: 10, favour: 2} : L.you), alive: true, drivers: [], hires: [], bench: [], rel: {}, truce: {}, wars: {}, ledger: {}, hold: 0, clues: 0, bigs: {}, hq: null, boost: 1}, d); S.players.push(P); S.fog.push(new Uint8Array(N)); return P; };
        player(0, {id: 'you', name: o.company || 'Universal Freight', short: 'You', human: true, livery: o.livery || 'green', style: o.style || 'family'});
        rivals.forEach((r, i) => { const c = D.RIVALS[r]; player(i + 1, {id: r, name: c.name, short: c.short, livery: c.livery, style: c.style, boost: (0.45 + L.them * 0.6) * (c.ai.money || 1)}); });
        if (Q.poor) S.players[0].res = {cash: 900, fuel: 45, parts: 4, favour: 1};

        /* depots teach different things */
        const shuffled = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R.rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, byLvl = l => Object.keys(D.TRICKS).filter(t => D.TRICKS[t].lvl === l);
        Object.values(S.places).forEach(q => { if (q.city) q.school = [shuffled(byLvl(1)).slice(0, 3), shuffled(byLvl(2)).slice(0, 2), shuffled(byLvl(3)).slice(0, 1)]; });

        homes.forEach((id, i) => {
            const q = S.places[id];
            q.owner = i; q.loyal = 90; q.built = {counter: 1, lot1: 1, crib: 1}; q.stock = {ute: 5}; S.players[i].hq = id;
            if (i && level >= 2) { q.built.lot2 = 1; q.stock.van = 4; }
            // some of them have been at it for years
            if (i && Q.settled) { ['lot2', 'lot3', 'sales1', 'gate1', 'shop1', 'ware1'].forEach(b => { q.built[b] = 1; }); q.stock.rigid = 3; R.addTo(q.army, 'rigid', 7); R.addTo(q.army, 'van', 10); R.addTo(q.army, 'semi', 2); }
            if (!i && Q.gift) { Q.gift.built.forEach(b => { q.built[b] = 1; }); q.stock.rigid = 3; S.players[0].res.cash += Q.gift.cash; S.players[0].res.parts += Q.gift.parts; }
            if (i && level >= 3) q.built.sales1 = 1;
        });
        R.dirty(S);
        const zone = t => clamp((Math.min(...homes.map(h => W.near(W.byId[h].t, t))) - 5) / 38, 0, 1);

        /* locals who were there first */
        Object.values(S.places).forEach(q => {
            if (q.owner >= 0) return;
            const t = W.byId[q.id].t, z = zone(t), put = (list, v) => { const n = list.length; list.forEach(u => { const k = Math.round(v / n / U[u].val * (0.85 + R.rnd(S) * 0.3)); if (k > 0) R.addTo(q.army, u, k); }); };
            if (q.city) {
                const size = D.CITIES[q.id].size, v = 74 + 330 * Math.pow(z, 1.1) + size * 17;
                put(v > 260 ? ['van', 'rigid', 'semi'] : ['ute', 'van', 'rigid'], v);
                q.built = {counter: 1, lot1: 1}; q.stock = {ute: 3};
                if (R.rnd(S) < 0.5) q.built.lot2 = 1; if (R.rnd(S) < 0.4) q.built.crib = 1; if (size > 3) q.built.sales1 = 1;
            } else if (z > 0.06 && R.rnd(S) < 0.58) put(R.rnd(S) < 0.5 ? ['ute', 'van'] : [R.pick(S, ['kombi', 'rigid', 'postie', 'tow'])], 26 + 150 * Math.pow(z, 1.15));
        });

        scatter(S, homes, zone);

        /* the load that went missing in 1978 */
        for (let k = 0; k < 4000 && !S.lost; k++) { const t = Math.floor(R.rnd(S) * N), k2 = W.terr[t]; if (!R.inPlay(S, t) || ![1, 2, 3, 4, 5, 8].includes(k2) || W.inland[t] < 4 || roadGap()[t] < 3 || R.objAt(S, t) || zone(t) < 0.25) continue; S.lost = {t, ax: R.rnd(S) - 0.5, ay: R.rnd(S) - 0.5, found: false}; }

        /* people */
        const mine = o.driver && !Q.hero ? o.driver : Q.hero || 'shaz';
        S.pool = Object.keys(D.DRIVERS).filter(id => !D.DRIVERS[id].boss && id !== mine);
        homes.forEach((id, i) => {
            const h = R.makeHero(S, i ? S.players[i].id : mine, i, W.byId[id].t);
            if (!i && Q.army) Q.army.forEach(a => R.addTo(h.army, a[0], a[1])); else R.addTo(h.army, 'rigid', 2);
            if (i) R.addTo(h.army, 'van', 1 + level);
            h.home = i ? id : h.home;
            R.dirty(S);
            h.mp = R.maxMp(S, h); h.mana = R.eff(S, h).max;
            R.reveal(S, i, h.t, 9);
        });
        // a gentlemen's agreement: nobody starts anything until everyone has unpacked
        S.pax = [12, 10, 8, 7, 5][level];
        S.players.forEach(a => S.players.forEach(b => { if (a !== b) a.truce[b.i] = S.pax; }));
        S.players.forEach(P => refreshHires(S, P));
        Object.values(S.places).forEach(q => { if (q.city) { R.freshLoads(S, q); R.freshLoads(S, q); } });
        // everybody owns a map: the capitals are not a secret
        S.stats.push(S.players.map(P => R.share(S, P.i)));
        return S;
    };

    let gaps = null;
    /* Tiles to the nearest road. */
    const roadGap = () => {
        if (gaps) return gaps;
        gaps = new Uint8Array(N).fill(99);
        let e = [];
        for (let t = 0; t < N; t++) if (W.road[t]) { gaps[t] = 0; e.push(t); }
        for (let d = 1; e.length && d < 40; d++) { const n = []; e.forEach(t => { const x = t % W.w, y = (t / W.w) | 0; for (let q = 0; q < 8; q++) { const a = x + W.DX[q], b = y + W.DY[q]; if (a < 0 || b < 0 || a >= W.w || b >= W.h) continue; const u = b * W.w + a; if (gaps[u] === 99 && W.terr[u]) { gaps[u] = d; n.push(u); } } }); e = n; }
        return gaps;
    };
    FL.roadGap = roadGap;

    /* Somebody suitable to stand in the way, worth about v. */
    const WILD = {green: ['bike', 'postie', 'magpie', 'kombi', 'icecream', 'tow', 'works', 'nomad'], dry: ['nomad', 'kombi', 'header', 'works', 'tow', 'postie', 'nomad'], far: ['header', 'works', 'tow', 'semi', 'nomad', 'rigid']};
    const crowd = function (S, t, v) { const k = W.terr[t], l = (v > 230 ? WILD.far : [1, 6].includes(k) ? WILD.green : WILD.dry).filter(u => { const n = v / U[u].val; return n >= 1.6 && n <= 42; }), u = R.pick(S, l.length ? l : ['kombi']); return {u, n: Math.max(1, Math.round(v / U[u].val))}; };

    function scatter(S, homes, zone) {
        const used = new Uint8Array(N), G = roadGap(), scale = S.mask ? 0.42 : 1, reach = FL.flood(W.byId[homes[0]].t, t => !R.inPlay(S, t) ? Infinity : W.road[t] ? 1 : W.COST[W.terr[t]]);
        const mark = (t, r) => { const x = t % W.w, y = (t / W.w) | 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W.w && b < W.h) used[b * W.w + a] = 1; } };
        W.places.forEach(p => mark(p.t, p.city ? 2 : 1));
        const free = t => t >= 0 && t < N && W.terr[t] && W.terr[t] !== W.T.peak && !used[t] && R.inPlay(S, t) && reach.cost[t] < Infinity;
        const put = (t, k, o) => { const q = Object.assign({id: 'o' + ++S.ids, k, t}, o); S.objs[q.id] = q; mark(t, 1); return q; };
        const guard = (t, f, lo) => crowd(S, t, (lo || 24) + 250 * Math.pow(zone(t), 1.25) * (f || 1) * (0.85 + R.rnd(S) * 0.3));

        W.big.forEach(b => { if (free(b.t) || R.inPlay(S, b.t) && !W.road[b.t] && reach.cost[b.t] < Infinity) put(b.t, 'big', {big: b.id}); });
        // two very large holes
        [['KGI', 2, 1], ['NEW', -2, 1]].forEach(q => { const p = W.byId[q[0]], t = p.t + q[1] + q[2] * W.w; if (R.inPlay(S, t) && W.terr[t] && !W.road[t]) put(t, 'pit', {guard: {u: 'haul', n: q[0] === 'KGI' ? 5 : 3}, rank: q[0] === 'KGI' ? 2 : 1}); });
        // each headquarters gets a few easy things nearby
        homes.forEach(id => {
            const c = W.byId[id].t, close = (a, b) => { for (let k = 0; k < 400; k++) { const x = c % W.w + Math.round((R.rnd(S) - 0.5) * 2 * b), y = ((c / W.w) | 0) + Math.round((R.rnd(S) - 0.5) * 2 * b), t = y * W.w + x; if (x < 0 || x >= W.w || W.near(t, c) < a || !free(t) || W.road[t] || G[t] > 3) continue; return t; } return -1; }, set = (a, b, k, o) => { const t = close(a, b); if (t >= 0) put(t, k, o ? o(t) : {}); };
            set(2, 6, 'load', () => ({res: 'cash', n: 450})); set(3, 7, 'load', () => ({res: 'parts', n: 4})); set(3, 8, 'load', () => ({res: 'fuel', n: 8})); set(4, 9, 'chest', () => ({})); set(5, 11, 'chest', t => ({guard: guard(t, 1)})); set(5, 12, 'board', () => ({trick: R.pick(S, ['horn', 'pies', 'hivis', 'run'])}));
        });
        const any = (road, tries) => { for (let k = 0; k < (tries || 900); k++) { const t = Math.floor(R.rnd(S) * N); if (!free(t) || !!W.road[t] !== !!road || road && W.road[t] === 3) continue; if (!road) { const g = G[t]; if (R.rnd(S) > (g <= 1 ? 0.95 : g === 2 ? 0.75 : g === 3 ? 0.5 : g === 4 ? 0.3 : 0.1)) continue; } return t; } return -1; };
        const some = (n, k, f, road) => { for (let i = 0; i < Math.round(n * scale); i++) { const t = any(road); if (t >= 0) put(t, k, f ? f(t, i) : {}); } };
        // people in the way, spread along the roads
        const mobs = [];
        for (let i = 0; i < Math.round(30 * scale); i++) { const t = any(true); if (t < 0 || zone(t) < 0.03 || mobs.some(m => W.near(m, t) < 6)) continue; mobs.push(t); put(t, 'mob', guard(t, 0.9, 20)); }
        some(5, 'toll', () => ({owner: -1}), true);
        some(44, 'load', t => { const r = R.rnd(S), z = 0.7 + zone(t); return Object.assign(r < 0.5 ? {res: 'cash', n: Math.round(R.int(S, 6, 14) * 50 * z)} : r < 0.75 ? {res: 'parts', n: Math.round(R.int(S, 3, 6) * z)} : r < 0.93 ? {res: 'fuel', n: Math.round(R.int(S, 6, 14) * z)} : {res: 'favour', n: 1}, R.rnd(S) < 0.18 ? {guard: guard(t, 0.7)} : {}); });
        some(26, 'chest', t => R.rnd(S) < 0.42 ? {guard: guard(t)} : {});
        some(13, 'gear', t => { const z = zone(t), k = R.rnd(S) * 0.7 + z * 0.75, rank = k < 0.35 ? 1 : k < 0.75 ? 2 : k < 1.15 ? 3 : 4, g = R.rollGear(S, rank); return {gear: g, guard: crowd(S, t, 22 + rank * 34 + 130 * z * rank * 0.5)}; });
        some(15, 'roadhouse'); some(6, 'wash'); some(8, 'lookout'); some(8, 'van'); some(5, 'garage', t => R.rnd(S) < 0.5 ? {guard: guard(t, 0.8)} : {});
        some(8, 'oldhand', () => ({skill: R.pick(S, Object.keys(D.SKILLS))})); some(3, 'college', t => ({offers: [0, 1, 2].map(() => R.pick(S, Object.keys(D.SKILLS))).filter((v, i, a) => a.indexOf(v) === i), guard: guard(t, 0.8)}));
        some(3, 'swap', () => ({sale: [R.rollGear(S, 1), R.rollGear(S, 2), R.rollGear(S, 2), R.rollGear(S, 3)].filter((v, i, a) => a.indexOf(v) === i)}));
        some(8, 'ruin', t => ({guard: guard(t, 1.5, 70), rank: zone(t) > 0.5 ? 2 : 1})); some(9, 'board', t => ({trick: R.pick(S, Object.keys(D.TRICKS).filter(k => D.TRICKS[k].lvl < 3)), guard: R.rnd(S) < 0.4 ? guard(t, 0.7) : null}));
        some(9, 'park', (t, i) => { const u = ['kombi', 'nomad', 'tow', 'header', 'postie', 'icecream'][i % 6]; return {unit: u, stock: Math.max(1, Math.round(90 / U[u].val))}; });
        some(7, 'hitch', t => { const l = Object.values(S.places).filter(q => { const d = W.near(W.byId[q.id].t, t); return d > 14 && d < 48; }); return {to: R.pick(S, l).id}; });
        R.dirty(S);
    }

    function refreshHires(S, P) {
        P.hires.forEach(id => { if (!S.heroes[id] || S.heroes[id].owner < 0) S.pool.push(id); });
        P.hires = [];
        const near = P.hq ? W.byId[P.hq].t : 0, ok = S.pool.filter(id => { const d = D.DRIVERS[id]; return !d.rare || S.week > (id === 'col' ? 26 : 14); });
        for (let i = 0; i < 2 && ok.length; i++) {
            // people mostly look for work near home
            const w = ok.map(id => 1 / (12 + W.near(W.byId[D.DRIVERS[id].home].t, near)));
            let r = R.rnd(S) * w.reduce((a, b) => a + b, 0), j = 0;
            while (j < w.length - 1 && r > w[j]) { r -= w[j]; j++; }
            const id = ok.splice(j, 1)[0];
            P.hires.push(id); S.pool = S.pool.filter(x => x !== id);
        }
    }

    /* ================================================================ stopping at things
     * see: what it says, and what you can do about it. go: do it; returns what happened. ai: which option a rival takes. */
    const once = (h, o) => !!h.seen[o.id];
    const got = (S, h, res, n) => { S.players[h.owner].res[res] += n; return '+' + (res === 'cash' ? R.money(n) : n + ' ' + (res === 'favour' ? n === 1 ? 'favour' : 'favours' : res)); };
    const take = (S, o) => { delete S.objs[o.id]; R.dirty(S); };
    const V = FL.VISIT = {
        load: {see: (S, h, o) => ({title: 'Fallen load', text: D.OBJ.load.text, auto: true}), go: (S, h, o) => { const t = got(S, h, o.res, o.n); take(S, o); return {text: t, good: true}; }},
        chest: {
            see: (S, h, o) => ({title: 'Unclaimed freight', text: 'Nobody’s name is on it, though someone’s name used to be.', opts: [{label: 'Sell it', note: '+' + R.money(o.n || 1200)}, {label: 'Find out whose it is', note: '+' + Math.round((o.n || 1200) * 0.36) + ' experience'}]}),
            go: (S, h, o, i) => { const n = o.n || 1200; take(S, o); if (i === 1) { const x = R.gain(S, h, n * 0.36); return {text: 'It took four phone calls and a drive. They cried. +' + x + ' experience.', good: true}; } S.players[h.owner].res.cash += n; return {text: 'Sold, no questions. ' + R.money(n) + '.', good: true}; }, ai: (S, h) => S.players[h.owner].res.cash < 2500 ? 0 : 1
        },
        gear: {see: (S, h, o) => ({title: D.GEAR[o.gear].name, text: D.GEAR[o.gear].text, auto: true, gear: o.gear}), go: (S, h, o) => { R.give(S, h, o.gear); take(S, o); return {text: D.GEAR[o.gear].name + ' picked up.', gear: o.gear, good: true}; }},
        stray: {see: (S, h, o) => ({title: 'Stray truck', text: 'Keys in it. Nobody for miles.', auto: true}), go: (S, h, o) => { if (!R.addTo(h.army, o.unit, o.n)) return {text: 'There’s no room in the convoy for a ' + R.low(U[o.unit].name) + '.'}; take(S, o); return {text: R.exact(o.n, o.unit) + ' joined the convoy.', good: true}; }},
        big: {
            see: (S, h, o) => { const b = D.BIG.find(x => x.id === o.big); return {title: b.name, text: once(h, o) ? 'Still big.' : b.text, auto: true}; },
            go: (S, h, o) => {
                const b = D.BIG.find(x => x.id === o.big), P = S.players[h.owner], out = [];
                if (!once(h, o)) { h.seen[o.id] = 1; h.prim[b.stat]++; out.push('+1 ' + D.PRIMS[b.stat][0] + '.'); }
                if (!P.bigs[o.big]) { P.bigs[o.big] = 1; P.clues++; if (S.lost && !S.lost.found && !P.i) { out.push(P.clues === 1 ? 'There’s a plaque about a road train that vanished in 1978, carrying a golden pallet. It gives a rough idea where.' : 'Another plaque. The search area for the lost load just got smaller.'); } }
                return {text: out.join(' ') || 'Still big.', good: out.length > 0, clue: true};
            }
        },
        roadhouse: {see: (S, h, o) => ({title: 'Roadhouse', text: h.seen[o.id] === S.week ? 'You’re still full from last time.' : D.OBJ.roadhouse.text, auto: true}), go: (S, h, o) => { if (h.seen[o.id] === S.week) return {text: 'You’re still full from last time.'}; h.seen[o.id] = S.week; h.mp += 600; h.mana = Math.min(R.eff(S, h).max, h.mana + 8); return {text: 'Pie, coffee, six more tiles this week.', good: true}; }},
        van: {see: (S, h) => ({title: 'Coffee van', text: D.OBJ.van.text, auto: true}), go: (S, h, o) => { if (h.seen[o.id] === S.week) return {text: 'It’s shut. There’s a sign. The sign says “Back later”.'}; h.seen[o.id] = S.week; const m = R.eff(S, h).max; h.mana = Math.max(h.mana, m) + 5; return {text: 'Thermos full, and one for the road.', good: true}; }},
        wash: {see: () => ({title: 'Truck wash', text: D.OBJ.wash.text, auto: true}), go: (S, h) => { if (h.wash) return {text: 'It’s still clean. Don’t be vain.'}; h.wash = 1; return {text: '+1 morale until the next showdown.', good: true}; }},
        lookout: {see: () => ({title: 'Scenic lookout', text: D.OBJ.lookout.text, auto: true}), go: (S, h, o) => { h.seen[o.id] = 1; return {text: 'You can see for miles.', seen: R.reveal(S, h.owner, o.t, 16), good: true}; }},
        oldhand: {
            see: (S, h, o) => { const k = D.SKILLS[o.skill]; return {title: 'Retired driver', text: once(h, o) ? 'You’ve heard this one.' : '“Sit down,” they say. “I’ll tell you about ' + k.name.toLowerCase() + '.” It takes four hours.', auto: true, skill: o.skill}; },
            go: (S, h, o) => { if (once(h, o)) return {text: 'You’ve heard this one.'}; if (R.skill(h, o.skill)) { h.seen[o.id] = 1; const x = R.gain(S, h, 180); return {text: 'You knew most of it already. +' + x + ' experience.', good: true}; } if (!R.learn(S, h, o.skill)) return {text: 'You can’t fit any more in your head. ' + D.SKILL_MAX + ' skills is plenty.'}; h.seen[o.id] = 1; return {text: 'Learned ' + D.SKILLS[o.skill].name + ', on L-plates.', skill: o.skill, good: true}; }
        },
        college: {
            see: (S, h, o) => ({title: 'Heavy vehicle college', text: once(h, o) ? 'One course each. They’re strict about it.' : 'Pick a course. It costs $1,500 and there’s a certificate.', opts: once(h, o) ? null : o.offers.map(s => { const r = R.skill(h, s); return {label: D.SKILLS[s].name, note: r >= 3 ? 'Already fully licensed' : r ? 'Move up to ' + D.RANKS3[r + 1] : 'Start on L-plates', off: r >= 3 || !r && h.skills.length >= D.SKILL_MAX || S.players[h.owner].res.cash < 1500}; }), leave: true}),
            go: (S, h, o, i) => { const s = o.offers[i], P = S.players[h.owner]; if (once(h, o) || i < 0 || P.res.cash < 1500 || !R.learn(S, h, s)) return {text: 'Maybe next semester.'}; P.res.cash -= 1500; h.seen[o.id] = 1; return {text: D.SKILLS[s].name + ': ' + D.RANKS3[R.skill(h, s)] + '. The certificate is laminated.', skill: s, good: true}; }, ai: (S, h, o) => S.players[h.owner].res.cash > 4000 && !once(h, o) ? o.offers.findIndex(s => R.skill(h, s) < 3 && (R.skill(h, s) || h.skills.length < D.SKILL_MAX)) : -1
        },
        garage: {see: (S, h, o) => ({title: 'Bush mechanic', text: once(h, o) ? 'A thumbs up from under something.' : D.OBJ.garage.text, opts: once(h, o) ? null : [{label: 'Make it go', note: '+2 Hustle'}, {label: 'Make it stop', note: '+2 Grit'}]}), go: (S, h, o, i) => { if (once(h, o)) return {text: 'All good.'}; h.seen[o.id] = 1; h.prim[i ? 'grit' : 'hustle'] += 2; return {text: i ? '+2 Grit. It stops now. It really stops.' : '+2 Hustle. The noise is normal.', good: true}; }, ai: (S, h) => h.prim.hustle > h.prim.grit ? 1 : 0},
        swap: {see: (S, h, o) => ({title: 'Swap meet', text: D.OBJ.swap.text, shop: true}), go: (S, h, o, i) => { const g = o.sale[i], P = S.players[h.owner], c = R.gearPrice(g); if (!g || P.res.cash < c) return {text: 'Just looking.'}; P.res.cash -= c; o.sale.splice(i, 1); R.give(S, h, g); return {text: D.GEAR[g].name + ' for ' + R.money(c) + '.', gear: g, good: true}; }, ai: (S, h, o) => S.players[h.owner].res.cash > 9000 ? o.sale.findIndex(g => R.gearPrice(g) < S.players[h.owner].res.cash * 0.3) : -1},
        toll: {see: () => ({title: 'Toll gantry', text: D.OBJ.toll.text, auto: true}), go: (S, h, o) => { if (o.owner === h.owner) return {text: 'It’s yours. Beep.'}; o.owner = h.owner; R.dirty(S); return {text: 'The gantry is yours: $180 a week, and rivals pay to pass.', good: true}; }},
        ruin: {see: (S, h, o) => ({title: 'Abandoned depot', text: o.done ? 'You already have everything that was worth having.' : D.OBJ.ruin.text, auto: true}), go: (S, h, o) => { if (o.done) return {text: 'Dust, mostly.'}; o.done = S.week; const P = S.players[h.owner], c = 900 * o.rank + R.int(S, 4, 12) * 50, g = R.rollGear(S, o.rank + 1); P.res.cash += c; P.res.parts += 3 * o.rank; R.give(S, h, g); return {text: 'In the safe: ' + R.money(c) + ', ' + 3 * o.rank + ' parts and the ' + D.GEAR[g].name + '.', gear: g, good: true}; }},
        pit: {see: (S, h, o) => ({title: 'The Super Pit', text: o.done ? 'It’s just a hole now. An extremely good hole.' : 'The haul trucks have gone home. The office is open.', auto: true}), go: (S, h, o) => { if (o.done) return {text: 'It’s just a hole now.'}; o.done = S.week; const P = S.players[h.owner]; P.res.cash += 7000 * o.rank; P.res.parts += 12; P.res.favour += 2; const g = [R.rollGear(S, 3), R.rollGear(S, 4)]; if (o.rank > 1) g.push(R.rollGear(S, 4)); g.forEach(x => R.give(S, h, x)); return {text: R.money(7000 * o.rank) + ', 12 parts, 2 favours, and ' + g.map(x => 'the ' + D.GEAR[x].name).join(', ') + '. They weighed you on the way out and you waved.', gear: g[0], good: true}; }},
        hitch: {see: (S, h, o) => ({title: 'Hitchhiker', text: 'The sign says ' + R.info(o.to).name.toUpperCase() + '. They promise not to talk the whole way. This turns out to be untrue.', opts: [{label: 'Hop in', note: 'Drop them in ' + R.info(o.to).name + ' for experience and a favour'}, {label: 'Wave', note: 'Keep driving'}]}), go: (S, h, o, i) => { if (i) return {text: 'You waved. They waved back, with fewer fingers.'}; h.cargo.push({id: ++S.ids, pax: true, n: 0, kind: 'pax', from: nearest(S, o.t), to: o.to, pay: 0, w: S.week, by: 999, due: 999}); take(S, o); return {text: 'They’ve brought their own sandwiches. Next stop, ' + R.info(h.cargo[h.cargo.length - 1].to).name + '.', good: true}; }, ai: () => 0},
        board: {see: (S, h, o) => { const t = D.TRICKS[o.trick]; return {title: 'Truck stop noticeboard', text: 'Between a lost cat and a bed for sale: how to do a ' + t.name + '.', auto: true, trick: o.trick}; }, go: (S, h, o) => { const t = D.TRICKS[o.trick]; if (h.tricks.includes(o.trick)) return {text: 'You know that one.'}; if (t.lvl > 1 && R.skill(h, 'yarns') < t.lvl) return {text: 'It’s a good trick, but you’d need ' + D.RANKS3[t.lvl] + ' in Yarn Spinning to pull it off.'}; h.tricks.push(o.trick); return {text: 'Learned ' + t.name + '.', trick: o.trick, good: true}; }},
        park: {see: (S, h, o) => ({title: D.PARKS[o.unit], text: o.stock ? R.count(o.stock, o.unit) + ' would come along.' : 'Everyone’s already gone. More next month.', recruit: true}), go: (S, h, o, n) => { const c = Math.round(U[o.unit].cost.cash * 0.8), P = S.players[h.owner]; n = Math.min(n || 0, o.stock, Math.floor(P.res.cash / c)); if (n < 1 || !R.fits(h.army, o.unit)) return {text: n < 1 ? 'Maybe next time.' : 'No room in the convoy.'}; P.res.cash -= n * c; o.stock -= n; R.addTo(h.army, o.unit, n); R.dirty(S); return {text: R.exact(n, o.unit) + ' joined for ' + R.money(n * c) + '.', good: true}; }, ai: (S, h, o) => R.fits(h.army, o.unit) && ['tow', 'header', 'icecream'].includes(o.unit) ? Math.floor(Math.min(o.stock, S.players[h.owner].res.cash * 0.25 / U[o.unit].cost.cash)) : 0}
    };
    const nearest = (S, t) => Object.values(S.places).sort((a, b) => W.near(W.byId[a.id].t, t) - W.near(W.byId[b.id].t, t))[0].id;
    R.see = (S, h, o) => V[o.k] ? V[o.k].see(S, h, o) : null;
    R.visit = function (S, h, o, i) { const r = V[o.k] ? V[o.k].go(S, h, o, i) : null; R.dirty(S); return r; };
    /* Where the plaques say the lost load is: a circle that shrinks. */
    R.clue = function (S, p) { const n = S.players[p].clues; if (!n || !S.lost || S.lost.found) return null; const r = [0, 30, 22, 16, 11, 7.5, 5, 3.4, 2.2, 1.4, 0.6][Math.min(10, S.mask ? n * 2 : n)]; return {x: S.lost.t % W.w + S.lost.ax * r * 1.2, y: ((S.lost.t / W.w) | 0) + S.lost.ay * r * 1.2, r}; };
    /* Get the shovel out. Takes the rest of the week. */
    R.dig = function (S, h) { if (h.mp < 900) return {text: 'Digging takes most of a week. Start with a fresh one.', no: true}; h.mp = 0; if (S.lost && !S.lost.found && W.near(h.t, S.lost.t) < 1.5) { S.lost.found = true; R.give(S, h, 'pallet'); return {text: 'Two metres down, under a tarp: a road train, 1978, still in gear. On the back trailer is a golden pallet.', gear: 'pallet', good: true}; } return {text: R.pick(S, ['A shoe.', 'Rock. Then different rock.', 'A smaller shovel.', 'Nothing, but a very neat hole.'])}; };
    R.holdsPallet = (S, q) => R.herosAt(S, W.byId[q.id].t).find(h => h.owner === q.owner && R.wearing(h).concat(h.bag).includes('pallet'));

    /* ================================================================ things that just happen */
    const HEAD = 0.36;
    const roadsNear = (S, lon, lat, r) => { const x = W.px(lon), y = W.py(lat), out = []; for (let t = 0; t < N; t++) if (W.road[t] && W.road[t] < 3 && W.placeAt[t] < 0 && Math.hypot(t % W.w + 0.5 - x, ((t / W.w) | 0) + 0.5 - y) < r && R.inPlay(S, t) && !R.heroAt(S, t)) out.push(t); return out; };
    const cityOf = (S, p, f) => { const l = R.cities(S, p).filter(f || (() => true)); return l.length ? R.pick(S, l) : null; };
    const E = FL.EVENTS = {
        flood: {
            w: S => (D.MONTHS[S.month].wet || D.SCENARIOS[S.scen].wet ? 5 : 1.6),
            run(S) { const l = [['the Bruce Highway near Tully', 145.9, -18.1], ['the Bruce near Rockhampton', 150.9, -24.1], ['the Stuart Highway near Katherine', 132.8, -15.6], ['the Sturt near Hay', 144.4, -34.7], ['the Victoria Highway near the Ord', 129.6, -15.7], ['the Newell near Moree', 149.8, -29.5], ['the Mitchell near Bourke', 146.5, -30.9], ['the Flinders near Hughenden', 143.8, -20.85], ['the North West Coastal near Carnarvon', 114.2, -24.0]].filter(q => roadsNear(S, q[1], q[2], 2.2).length), q = R.pick(S, l); if (!q) return; const wk = S.week + R.int(S, 1, 3); roadsNear(S, q[1], q[2], 2.4).forEach(t => { S.closed[t] = wk; }); R.tell(S, 0, 'Flood: ' + q[0] + ' is under water. There’s a sign up. The sign is also under water. Closed until week ' + (wk + 1) + '.', {icon: 'flood', t: Math.floor(W.py(q[2])) * W.w + Math.floor(W.px(q[1])), big: true}); }
        },
        shortage: {w: () => 1.1, when: S => S.shortage < S.week, run(S) { S.shortage = S.week + 2; R.tell(S, 0, 'Somebody on the radio said there was a fuel shortage, so now there is one. Diesel costs two and a half times as much for three weeks.', {icon: 'fuel', big: true}); }},
        heat: {w: () => 1, run(S) { const l = Object.values(S.places).filter(q => q.city), n = 3; for (let i = 0; i < n; i++) { const q = R.pick(S, l), c = R.makeLoad(S, q, {cold: true, pay: 1.45}); if (c) q.freight.push(c); } R.tell(S, 0, 'Heatwave. It’s 46 in the shade and someone has stolen the shade. Extra refrigerated freight, at better prices, has turned up in a few cities.', {icon: 'sun'}); }},
        gov: {w: S => S.week > 5 ? 1.5 : 0, run(S) { govLoad(S); }},
        cyclone: {w: S => (D.SCENARIOS[S.scen].wet ? 2 : 0.7), run(S) { const q = R.pick(S, ['TSV', 'CNS', 'DRW', 'PHE', 'ROK'].filter(k => S.places[k])); if (!q) return; const p = W.byId[q], nm = R.pick(S, ['Gavin', 'Beryl', 'Kaylene', 'Trevor', 'Doreen', 'Craig']); roadsNear(S, W.lonOf(p.x + 0.5), W.latOf(p.y + 0.5), 4).forEach(t => { S.closed[t] = S.week + 1; }); S.places[q].strike = S.week + 1; R.tell(S, 0, 'Cyclone ' + nm + ' has crossed the coast at ' + p.name + '. Roads are shut and the depot’s closed for two weeks. ' + nm + ' has been downgraded to a pest.', {icon: 'flood', t: p.t, big: true}); }},
        mice: {w: () => 0.8, run(S) { const l = Object.values(S.places).filter(q => q.city && q.freight.length > 1 && W.terr[W.byId[q.id].t] !== 6); if (!l.length) return; const q = R.pick(S, l); q.freight.splice(0, Math.ceil(q.freight.length / 2)); R.tell(S, 0, 'Mouse plague in ' + R.nameOf(q) + '. Half the freight there has been eaten. The other half is mostly mice.', {icon: 'bad', t: W.byId[q.id].t}); }},
        final: {w: () => 0.7, run(S) { S.flags.final = S.week; Object.values(S.heroes).forEach(h => { if (h.owner >= 0) h.mp = Math.round(h.mp * 0.8); }); R.tell(S, 0, 'It’s the grand final. Everyone stopped to watch. A fifth of the week is gone and nobody will say who won.', {icon: 'clock'}); }},
        stray: {w: () => 0.9, run(S) { const u = R.pick(S, S.week > 24 ? ['semi', 'reefer', 'rigid', 'bdub'] : ['rigid', 'van', 'reefer']), G = roadGap(); for (let k = 0; k < 600; k++) { const t = Math.floor(R.rnd(S) * N); if (!R.inPlay(S, t) || !W.terr[t] || W.terr[t] === 9 || W.road[t] || G[t] > 3 || R.objAt(S, t) || R.heroAt(S, t) || W.placeAt[t] >= 0) continue; const id = 'o' + ++S.ids; S.objs[id] = {id, k: 'stray', t, unit: u, n: u === 'van' ? 3 : u === 'bdub' ? 1 : 2}; R.dirty(S); R.tell(S, 0, 'Someone’s reported ' + R.low(R.exact(S.objs[id].n, u)) + ' parked ' + (W.near(t, W.byId[nearest(S, t)].t) < 4 ? 'just outside ' : 'somewhere past ') + R.info(nearest(S, t)).name + ', keys in. First one there gets it.', {icon: 'star', t}); return; } }},

        /* ones that want an answer */
        strike: {
            w: () => 1.3, ask: true, when: S => !!cityOf(S, 0, q => q.strike < S.week && !unionIn(S, q)), run(S) { const q = cityOf(S, 0, x => x.strike < S.week && !unionIn(S, x)); return {place: q.id}; },
            text: (S, d) => ({title: 'Strike in ' + R.info(d.place).name, text: 'The crib room has run out of the good biscuits, and it has come to this. Nobody’s loading anything.', t: W.byId[d.place].t, opts: [{label: 'Settle', note: R.money(strikeCost(S, d)), off: S.players[0].res.cash < strikeCost(S, d)}, {label: 'Call in a favour', note: '1 favour', off: S.players[0].res.favour < 1}, {label: 'Wait it out', note: 'Closed for three weeks, and nobody forgets'}]}),
            go(S, d, i) { const q = S.places[d.place], P = S.players[0]; if (i === 0) { P.res.cash -= strikeCost(S, d); return 'Back to work, with the good biscuits.'; } if (i === 1) { P.res.favour--; return 'Somebody’s cousin rang somebody. It’s sorted.'; } q.strike = S.week + 2; q.loyal = Math.max(5, q.loyal - 18); return 'You waited. So did everyone else’s freight.'; }
        },
        poach: {
            w: S => S.players[0].drivers.length > 1 ? 1 : 0, ask: true, run(S) { const l = R.heroes(S, 0).filter(h => h.lvl < 12), o = S.players.filter(p => p.i && p.alive); if (!l.length || !o.length) return null; const h = R.pick(S, l), r = R.pick(S, o); return {hero: h.id, by: r.i, c: 300 + h.lvl * 130}; }, when: S => S.players.some(p => p.i && p.alive),
            text: (S, d) => { const h = S.heroes[d.hero], n = D.DRIVERS[d.hero].name, m = R.eff(S, h).morale; return {title: n + ' has had an offer', text: S.players[d.by].name + ' has offered ' + n + ' a job. It comes with a company cap.', hero: d.hero, opts: [{label: 'Match it', note: R.money(d.c), off: S.players[0].res.cash < d.c}, {label: 'Appeal to their better nature', note: m >= 2 ? 'They’ll stay' : m === 1 ? 'They’ll probably stay' : 'Could go either way'}, {label: 'Wish them well', note: 'They leave, and take their trucks'}]}; },
            go(S, d, i) { const h = S.heroes[d.hero], P = S.players[0], n = D.DRIVERS[d.hero].name; if (h.owner !== 0) return 'Too late.'; if (i === 0) { P.res.cash -= d.c; return n + ' is staying, and has kept the cap.'; } const m = R.eff(S, h).morale; if (i === 1 && R.rnd(S) < (m >= 2 ? 1 : m === 1 ? 0.8 : m === 0 ? 0.55 : 0.25)) { R.gain(S, h, 150); return n + ' thought about it, for a whole pie, and is staying.'; } const O = S.players[d.by]; if (O.drivers.length < R.maxDrivers(S, d.by) + 1 && O.hq) { P.drivers = P.drivers.filter(x => x !== h.id); O.drivers.push(h.id); h.owner = d.by; h.cargo = []; h.route = null; R.dirty(S); } else R.sendHome(S, h, true); return n + ' has gone to ' + O.name + '. They left a note. It says “sorry” and has a drawing of a truck.'; }
        },
        lunch: {w: () => 0.9, ask: true, run: S => ({c: 500 + 40 * Math.min(30, S.week)}), text: (S, d) => ({title: 'A long lunch', text: 'Someone from the Department would like to have lunch. The Department doesn’t eat cheaply.', opts: [{label: 'Pay for lunch', note: R.money(d.c) + ' for 2 favours', off: S.players[0].res.cash < d.c}, {label: 'Bring a sandwich', note: 'Nothing gained, nothing lost'}]}), go(S, d, i) { if (i) return 'It was a good sandwich.'; S.players[0].res.cash -= d.c; S.players[0].res.favour += 2; return 'Nobody said anything out loud, but you’re owed two favours.'; }},
        invoice: {w: () => 0.8, ask: true, run: S => ({c: 250 + R.int(S, 1, 8) * 50 + S.week * 6}), text: (S, d) => ({title: 'An invoice for “sundries”', text: 'It’s for ' + R.money(d.c) + '. Nobody ordered any sundries. Nobody is sure what they look like.', opts: [{label: 'Pay it', note: '−' + R.money(d.c), off: S.players[0].res.cash < d.c}, {label: 'Dispute it', note: 'Half the time it goes away. Half the time it doubles'}]}), go(S, d, i) { const P = S.players[0]; if (!i) { P.res.cash -= d.c; return 'Paid. Eleven boxes of sundries arrive. You have never seen anything like them.'; } if (R.rnd(S) < 0.5) return 'They’ve gone quiet. You’ve won, or they’re regrouping.'; P.res.cash -= d.c * 2; return 'It went to a tribunal. The tribunal also sent an invoice.'; }},
        video: {w: () => 0.7, run(S) { const h = R.pick(S, R.heroes(S, 0)); if (!h) return; R.owned(S, 0).forEach(q => { q.loyal = Math.min(100, q.loyal + 14); }); R.gain(S, h, 120); R.tell(S, 0, 'A video of ' + D.DRIVERS[h.id].name + ' reversing a trailer has been watched four million times. Customers everywhere like you a bit more.', {icon: 'star', hero: h.id}); }},
        ibis: {w: S => S.flags.ibis === undefined && S.week > 6 ? 1.2 : 0, ask: true, when: S => !!cityOf(S, 0), run: S => ({place: cityOf(S, 0).id}), text: (S, d) => ({title: 'An ibis has occupied Dock 3', text: 'In ' + R.info(d.place).name + '. It arrived with the prawns. ' + (S.players.some(p => p.id === 'ibis' && p.alive) ? 'This is either a coincidence or reconnaissance.' : 'It won’t make eye contact.'), t: W.byId[d.place].t, opts: [{label: 'Hire it', note: '$200 and a lanyard. Site security'}, {label: 'Surrender Dock 3', note: 'It was never a good dock'}]}), go(S, d, i) { if (i) { S.flags.ibis = 0; const q = S.places[d.place]; q.freight.splice(0, 1); return 'Dock 3 belongs to the ibis now.'; } S.flags.ibis = d.place; S.players[0].res.cash = Math.max(0, S.players[0].res.cash - 200); const q = S.places[d.place]; R.addTo(q.army, 'ute', 3); q.loyal = Math.min(100, q.loyal + 10); return 'Theft is down. Prawns are also down. Three utes have turned up to work for it.'; }},
        hail: {w: () => 0.9, ask: true, when: S => !!cityOf(S, 0), run(S) { const q = cityOf(S, 0), u = R.pick(S, S.week < 14 ? ['van', 'rigid'] : S.week < 34 ? ['rigid', 'reefer', 'semi'] : ['semi', 'bdub']), n = u === 'van' ? 4 : u === 'rigid' ? 3 : 2; return {place: q.id, u, n, c: Math.round(U[u].cost.cash * n * 0.5 / 10) * 10}; }, text: (S, d) => ({title: 'Hail sale', text: 'Trev has ' + R.low(R.exact(d.n, d.u)) + ' in ' + R.info(d.place).name + ' that got caught in the hail. They look like golf balls and drive like trucks.', t: W.byId[d.place].t, opts: [{label: 'Buy the lot', note: R.money(d.c) + ', half price', off: S.players[0].res.cash < d.c || !R.fits(S.places[d.place].army, d.u)}, {label: 'No thanks', note: 'Trev understands'}]}), go(S, d, i) { if (i) return 'Trev understands. Trev will be here next week.'; S.players[0].res.cash -= d.c; R.addTo(S.places[d.place].army, d.u, d.n); R.dirty(S); return 'They’re parked at the depot. Please don’t mention the dents.'; }}
    };
    const unionIn = (S, q) => R.herosAt(S, W.byId[q.id].t).some(h => h.owner === q.owner && R.eff(S, h).union);
    const strikeCost = (S, d) => 350 + 180 * D.CITIES[d.place].size;
    const govLoad = function (S) {
        const l = Object.values(S.places).filter(q => q.city), q = R.pick(S, l), size = Math.round(8 + Math.min(70, S.week * 1.5) * (0.6 + R.rnd(S) * 0.5)), far = l.filter(c => { const d = W.dist(q.id, c.id); return d > 1600 && d < 7000; });
        if (!far.length) return;
        const c = R.makeLoad(S, q, {to: S.places.CBR && R.rnd(S) < 0.3 && q.id !== 'CBR' ? 'CBR' : R.pick(S, far).id, n: size, pay: 2.1, gov: 2, weeks: 9, g: R.pick(S, ['paper', 'cones', 'chairs', 'medical', 'beds'])});
        c.kind = 'dry'; c.client = 'the Government';
        q.freight.push(c);
        R.tell(S, 0, 'Government contract: ' + c.n + ' pallets of ' + D.GOODS[c.g].name + ', ' + R.nameOf(q) + ' to ' + R.info(c.to).name + '. ' + R.money(c.pay) + ' and two favours. Any company can load it, at any depot.', {icon: 'gov', t: W.byId[q.id].t, big: true});
        S.flags.gov = c.id;
    };
    FL.E = {
        /* Something waiting for an answer, ready to show. */
        text: (S, ev) => E[ev.k].text(S, ev.d), go: (S, ev, i) => { const r = E[ev.k].go(S, ev.d, i); S.pending = S.pending.filter(x => x !== ev); R.dirty(S); return r; },
        roll(S) {
            if (S.week < 4 || R.rnd(S) > HEAD + (S.week > 20 ? 0.08 : 0)) return;
            const l = Object.keys(E).filter(k => S.flags.lastEv !== k && (!E[k].when || E[k].when(S))).map(k => [k, E[k].w(S)]).filter(q => q[1] > 0);
            let r = R.rnd(S) * l.reduce((n, q) => n + q[1], 0);
            const k = (l.find(q => (r -= q[1]) <= 0) || l[0])[0];
            S.flags.lastEv = k;
            const d = E[k].run(S);
            if (E[k].ask && d) S.pending.push({k, d});
        }
    };

    /* ================================================================ Monday morning */
    R.newWeek = function (S) {
        S.news = S.news.filter(n => n.w === S.week && n.keep);
        const live = S.players.filter(P => P.alive);
        // the week that was: everyone gets paid, then pays
        live.forEach(P => {
            const b = R.books(S, P.i), e = P.ledger;
            P.res.cash += b.cash; P.res.fuel += b.fuel; P.res.parts += b.parts; P.res.favour += b.favour;
            P.last = {rows: b.rows.concat(e.freight ? [['Deliveries', Math.round(e.freight)]] : [], e.fuel ? [['Fuel on the road', Math.round(e.fuel)]] : []), cash: b.cash + (e.freight || 0) + (e.fuel || 0)};
            P.ledger = {};
        });
        S.week++;
        R.dirty(S);
        const month = R.weekOf(S) === 1;
        S.fuelPrice = Math.round(clamp(S.fuelPrice + (R.rnd(S) - 0.5) * 18 + (100 - S.fuelPrice) * 0.12, 68, 155));
        Object.keys(S.closed).forEach(t => { if (S.closed[t] < S.week) delete S.closed[t]; });
        if (month) newMonth(S);

        // customers make up their minds
        Object.values(S.places).forEach(q => {
            if (q.owner < 0) return;
            const d = R.drift(S, q);
            q.loyal = clamp(q.loyal + d.n, 0, 100);
            if (q.loyal <= 0) {
                const w = S.players.filter(P => P.alive && P.wars[q.id]).sort((a, b) => R.reachOf(S, a.i, q.id).d - R.reachOf(S, b.i, q.id).d)[0];
                if (w) { const t = W.byId[q.id].t; R.herosAt(S, t).filter(h => h.owner === q.owner).forEach(h => { h.t = freeBeside(S, t); }); q.army = FIVE(); R.capture(S, q, w.i, 'price'); if (!w.i) R.tell(S, 0, R.s(R.nameOf(q)) + ' customers have come over to you. All it took was losing money for a month.', {icon: 'good', t, big: true}); }
            } else if (q.owner === 0 && d.n < 0 && q.loyal < 40) R.tell(S, 0, 'Customers in ' + R.nameOf(q) + ' are looking elsewhere. Loyalty ' + Math.round(q.loyal) + ', and falling.', {icon: 'war', t: W.byId[q.id].t});
        });
        S.players.forEach(P => Object.keys(P.wars).forEach(id => { const q = S.places[id]; if (!P.alive || q.owner < 0 || q.owner === P.i || q.excl >= S.week || R.truced(S, P.i, q.owner) || R.reachOf(S, P.i, id).d > R.WAR_RANGE) delete P.wars[id]; }));

        // drivers, thermoses and the odd speeding fine
        S.players.forEach(P => {
            if (!P.alive) return;
            const f = R.fx(S, P.i);
            // grudges fade, slowly
            Object.keys(P.rel).forEach(k => { P.rel[k] = Math.round(P.rel[k] * 9.2) / 10; });
            R.heroes(S, P.i).forEach(h => {
                const e = R.eff(S, h);
                h.mp = R.maxMp(S, h, e);
                h.mana = e.refill ? Math.max(h.mana, e.max) : Math.min(Math.max(e.max, h.mana), h.mana + Math.ceil(e.max * 0.22) + 2);
                if (e.fines && R.rnd(S) < 0.6) P.res.cash -= e.fines;
                if (f.xpWeek) R.gain(S, h, f.xpWeek);
                const q = R.placeAt(S, h.t);
                if (q && q.owner === P.i) R.rest(S, h, q);
            });
            // drivers who have been home long enough
            P.bench = P.bench.filter(b => { if (S.week - b.w < (f.rescue ? 1 : 2)) return true; if (f.rescue && P.hq && b.w === S.week - 1) { const h = S.heroes[b.id]; h.owner = P.i; h.t = W.byId[P.hq].t; P.drivers.push(h.id); R.dirty(S); h.mp = R.maxMp(S, h); R.tell(S, P.i, 'The flying doctor has dropped ' + D.DRIVERS[b.id].name + ' back in ' + R.info(P.hq).name + '.', {icon: 'good', hero: b.id}); return false; } if (S.week - b.w > 9) { if (!D.DRIVERS[b.id].boss) S.pool.push(b.id); return !!D.DRIVERS[b.id].boss; } return true; });
            // no money, no morale, and eventually no trucks
            P.broke = P.res.cash < 0 ? (P.broke || 0) + 1 : 0;
            if (P.broke >= 3) { const all = []; R.heroes(S, P.i).forEach(h => h.army.forEach((a, i) => { if (a) all.push([h.army, i, a]); })); R.owned(S, P.i).forEach(q => q.army.forEach((a, i) => { if (a) all.push([q.army, i, a]); })); all.sort((a, b) => U[b[2].u].cost.cash - U[a[2].u].cost.cash); if (all.length) { const x = all[0]; x[2].n--; P.res.cash += Math.round(U[x[2].u].cost.cash * 0.6); if (!x[2].n) x[0][x[1]] = null; R.tell(S, P.i, 'The bank has taken back a ' + R.low(U[x[2].u].name) + '. They were very polite.', {icon: 'bad', big: true}); R.heroes(S, P.i).forEach(h => R.trimLoad(S, h)); } }
        });

        // freight in, and the robots send some of it out again
        Object.values(S.places).forEach(q => {
            if (!q.city) return;
            R.freshLoads(S, q);
            if (q.owner >= 0 && q.built.ware2) { let n = 0; q.freight.slice().forEach(c => { if (n < 2 && !c.gov && S.places[c.to] && S.places[c.to].owner === q.owner) { n++; q.freight.splice(q.freight.indexOf(c), 1); const pay = Math.round(c.pay * 0.6), P = S.players[q.owner]; P.res.cash += pay; P.ledger.freight = (P.ledger.freight || 0) + pay; P.earned = (P.earned || 0) + pay; } }); }
        });
        FL.E.roll(S);
        S.stats.push(S.players.map(P => P.alive ? Math.round(R.share(S, P.i) * 10) / 10 : 0));
        S.players.forEach(P => { if (P.alive) R.checkOut(S, P.i); });
        S.turn = 0;
        return R.checkWin(S);
    };
    const freeBeside = (S, t) => { for (let r = 1; r < 4; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const u = t + i + j * W.w; if (u >= 0 && u < N && W.terr[u] && W.terr[u] !== 9 && !R.heroAt(S, u) && !R.objAt(S, u) && W.placeAt[u] < 0) { R.dirty(S); return u; } } return t; };
    const newMonth = function (S) {
        const last = S.month, l = D.MONTHS.map((m, i) => i).filter(i => i !== last && !(D.MONTHS[i].wet && S.mask));
        S.month = R.pick(S, l);
        R.dirty(S);
        const m = D.MONTHS[S.month];
        Object.values(S.places).forEach(q => {
            if (!q.city || q.strike >= S.week) return;
            D.LOTS.forEach(b => { if (!q.built[b]) return; const u = D.BUILDINGS[b].unit, g = q.owner < 0 ? U[u].grow * 0.5 : R.growth(S, q, u), n = Math.floor(g) + (R.rnd(S) < g % 1 ? 1 : 0); q.stock[u] = Math.min((q.stock[u] || 0) + n, Math.ceil(U[u].grow * 8)); });
            // the locals get a little more organised every month
            if (q.owner < 0) q.army.forEach(a => { if (a && R.rnd(S) < 0.45) a.n += Math.max(1, Math.round(a.n * 0.09)); });
        });
        Object.values(S.objs).forEach(o => { const g = o.k === 'mob' ? o : o.guard; if (g && g.u !== 'haul') { const x = g.n * 0.07; g.n += Math.floor(x) + (R.rnd(S) < x % 1 ? 1 : 0); } if (o.k === 'park') o.stock = Math.min(o.stock + Math.max(1, Math.round(55 / U[o.unit].val)), Math.round(260 / U[o.unit].val)); });
        S.players.forEach(P => { if (P.alive) refreshHires(S, P); });
        if (S.week > 4 && R.rnd(S) < 0.75) govLoad(S);
        S.news.unshift({text: 'The Bureau has declared this the Month of ' + m.name + '. ' + m.text, w: S.week, icon: 'month', big: true});
    };
    /* Next company, or next week. Returns 'week' when a new one starts. */
    R.endTurn = function (S) { do { S.turn++; } while (S.turn < S.players.length && !S.players[S.turn].alive); if (S.turn >= S.players.length) { R.newWeek(S); return 'week'; } return 'next'; };

    /* ================================================================ saving */
    const packBits = F => { let s = ''; for (let i = 0; i < N; i += 6) { let v = 0; for (let j = 0; j < 6; j++) if (F[i + j]) v |= 1 << j; s += String.fromCharCode(48 + v); } return s; }, unpackBits = s => { const F = new Uint8Array(N); for (let i = 0; i < s.length; i++) { const v = s.charCodeAt(i) - 48; for (let j = 0; j < 6; j++) if (v >> j & 1 && i * 6 + j < N) F[i * 6 + j] = 1; } return F; };
    FL.pack = S => JSON.stringify(Object.assign({}, S, {mask: null, fog: S.fog.map(packBits)}));
    FL.unpack = function (s) {
        W.build();
        const S = typeof s === 'string' ? JSON.parse(s) : s;
        if (!S || S.v !== 1 || !D.SCENARIOS[S.scen] || !Array.isArray(S.players) || !S.players.length || !Array.isArray(S.fog)) throw new Error('not a save');
        S.fog = S.fog.map(f => typeof f === 'string' ? unpackBits(f) : f);
        S.mask = maskFor(D.SCENARIOS[S.scen]);
        // cargo and dock entries must be the same objects, not lookalikes: they are, since nothing is shared
        R.dirty(S);
        return S;
    };
})(typeof globalThis !== 'undefined' ? globalThis : window);
