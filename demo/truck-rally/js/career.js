/* The business between races: money, freight offers, garage, sponsors, championship. No drawing in here. */
(function (root) {
    'use strict';
    const R = root.R = root.R || {};
    const K = R.career = {};
    const FREIGHT_PAY = [1, 1.7, 2.8];

    K.fresh = function (keep) {
        const pts = {me: 0};
        R.RIVALS.forEach(r => { pts[r.id] = 0; });
        return Object.assign({
            v: 1, name: 'You', cash: 3000, fame: 0, season: 1, div: 0, round: 0, titles: 0, truck: 'wombat', own: {wombat: {ups: {}, cond: 1}}, trailer: 0,
            crew: {}, sponsors: ['bakery'], pts, count: {wins: 0, races: 0, careful: 0, tolls: 0, podiums: 0, broken: 0},
            best: {coffee: 0, freight: 0, caravan: 0, endurance: 0, express: 0, forklift: 0, laps: {}},
            wins: {}, magnets: {}, paid: {}, told: {}, load: {freight: null, pallets: 12, tyre: 'all'}, savedAt: 0, settings: {music: true, sfx: true, scan: true}
        }, keep);
    };
    /* Fill in anything a save from an older version is missing. */
    K.adopt = function (s) {
        const fill = (b, o) => {
            Object.keys(b).forEach(k => {
                if (o[k] === undefined) o[k] = b[k];
                else if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && k !== 'own') fill(b[k], o[k]);
            });
            return o;
        };
        return fill(K.fresh(), s);
    };
    K.valid = o => !!o && o.v === 1 && isFinite(o.cash) && isFinite(o.round) && !!o.own && !!R.truck(o.truck) && !!o.own[o.truck] && o.div >= 0 && o.div < R.DIVISIONS.length;

    K.calendar = G => R.TRACKS.filter(t => !t.secret || G.titles > 0);
    K.track = G => K.calendar(G)[G.round];
    K.slots = G => G.fame >= 25 ? 3 : 2;

    /* This round's freight, the same however many times you look. */
    K.offers = function (G) {
        const rnd = R.rng(G.season * 977 + G.round * 131 + G.div * 7919 + 5), n = 4 + (G.crew.dispatcher ? 1 : 0);
        const pick = l => l.splice(Math.floor(rnd() * l.length), 1)[0], ids = f => R.FREIGHT.filter(f).map(x => x.id);
        const sturdy = ids(f => f.frag < 1.5), middling = ids(f => f.frag >= 1.5 && f.frag <= 4), fragile = ids(f => f.frag > 4);
        const first = G.season === 1 && G.round === 0 && G.div === 0;
        const got = first ? ['beetroot', 'pillows', 'cattle', 'tiles', 'loos'] :
            [pick(sturdy), pick(middling), pick(fragile), pick(rnd() < 0.5 ? sturdy : middling), pick(rnd() < 0.5 ? fragile : middling)];
        const house = R.truck(G.truck).trait === 'oversize' ? 1.5 : 1;
        return got.slice(0, n).map(id => ({id, pay: Math.round(R.freight(id).pay * (0.88 + rnd() * 0.3) * FREIGHT_PAY[G.div] * (G.crew.dispatcher ? 1.15 : 1) * house)}));
    };
    K.maxPallets = G => R.TRAILERS[G.trailer].pallets;
    /* What is loaded, tidied up so it always makes sense. */
    K.load = function (G) {
        const offers = K.offers(G), o = offers.find(x => x.id === G.load.freight) || null, pallets = o ? Math.min(G.load.pallets, K.maxPallets(G)) : 0;
        return {offer: pallets ? o : null, freight: pallets ? R.freight(o.id) : null, pallets, tyre: R.TYRES.find(t => t.id === G.load.tyre) || R.TYRES[1]};
    };
    K.mySpec = function (G, o) {
        const L = o && o.empty ? {freight: null, pallets: 0, tyre: R.TYRES[1]} : K.load(G);
        return R.makeSpec(R.truck(G.truck), {ups: G.own[G.truck].ups, freight: L.freight, pallets: L.pallets, trailers: R.rig(L.pallets), tyre: L.tyre, perks: {mattress: G.sponsors.includes('mattress')}});
    };
    K.look = G => ({shape: R.truck(G.truck).shape, extra: G.sponsors.includes('mattress') ? 'mattress' : ''});
    K.colour = function (G) { const c = G.own[G.truck].paint; return c === undefined ? R.truck(G.truck).col : c; };

    K.rivals = function (div) {
        const D = R.DIVISIONS[div];
        return R.RIVALS.map(r => ({
            id: r.id, name: r.name, ai: true, style: r.style, skill: r.skill, col: r.col, coffees: 1 + div, trailers: [34], look: {shape: r.shape, extra: r.wide ? 'wide' : '', trailer: r.col},
            spec: R.makeSpec({power: 5 + D.gear * 0.8, top: 5 + D.gear * 0.7, grip: 5.6 + D.gear * 0.4, tough: 6, wid: r.wide ? 16 : 12},
                {pace: D.pace, freight: R.freight('beetroot'), pallets: 9, trailers: [34]})
        }));
    };
    K.raceOpts = function (G, world) {
        const L = K.load(G), all = K.rivals(G.div);
        all.push({
            id: 'me', name: G.name, spec: K.mySpec(G), col: K.colour(G), look: K.look(G), freight: L.freight, pallets: L.pallets, trailers: R.rig(L.pallets),
            coffees: 2 + (G.crew.cook ? 2 : 0), cond: Math.max(0.35, G.own[G.truck].cond)
        });
        // the leader starts at the back; it makes for a better Sunday
        all.sort((a, b) => G.pts[a.id] - G.pts[b.id] || (a.id === 'me' ? 1 : b.id === 'me' ? -1 : 0)).forEach((e, i) => { e.grid = i; });
        return {world, mode: 'race', entrants: all, seed: G.season * 100 + G.round, unitStops: true};
    };

    /* ---------------------------------------------------------------- side events */
    K.SIDE = [
        {id: 'caravan', name: 'Caravan Carnage', unit: 'points', pay: s => s.score * 0.16,
            goal: 'Smash caravans for 90 seconds. Chain them for bigger scores. The nomads have been moved to deck chairs at a safe distance.'},
        {id: 'forklift', name: 'Forklift Grand Prix', unit: 'points', pay: s => s.score,
            goal: 'Four laps of Dock 3 with six boxes on the forks. Boxes fall off if you corner too hard.'},
        {id: 'endurance', name: 'Road Train Endurance', unit: 'points', pay: s => s.score * 0.06,
            goal: 'Every checkpoint adds a trailer and a few seconds. The road crosses itself. Do not run into yourself.'},
        {id: 'express', name: 'Express Delivery', unit: 'dollars', pay: s => s.score,
            goal: 'Slow down inside the ring to throw a parcel. Broken parcels pay less. Four to a load, then back to the depot.'}
    ];
    K.sideOpts = function (G, mode, world) {
        const o = {world, mode, seed: Date.now() % 9999}, T = R.truck(G.truck), ups = G.own[G.truck].ups, me = {id: 'me', name: G.name, col: K.colour(G), look: K.look(G)};
        if (mode === 'forklift') {
            const base = {power: 6, top: 3.2, grip: 7.5, tough: 6}, look = {shape: 'forklift'};
            o.entrants = R.RIVALS.map((r, i) => ({id: r.id, name: r.name, ai: true, style: r.style, skill: r.skill, grid: i, col: r.col, look, stack: 6, spec: R.makeSpec(base, {forklift: true, pace: 0.9 + G.div * 0.06})}));
            o.entrants.push(Object.assign(me, {grid: 5, col: R.C.orange, look, stack: 6, spec: R.makeSpec(base, {forklift: true})}));
        } else if (mode === 'endurance') {
            o.respec = n => R.makeSpec(T, {ups, trailers: Array(n).fill(30), freight: R.freight('beetroot'), pallets: n * 3});
            o.entrants = [Object.assign(me, {look: Object.assign({trailer: K.colour(G)}, K.look(G)), trailers: [30], coffees: 3, spec: o.respec(1)})];
        } else if (mode === 'caravan') {
            o.entrants = [Object.assign(me, {coffees: 3, spec: R.makeSpec(T, {ups})})];
        } else {
            const van = {power: 6.4, top: 4.6, grip: 8, tough: 6, len: 20, wid: 11};
            o.entrants = [Object.assign(me, {col: R.C.yellow, look: {shape: 'cabover'}, spec: R.makeSpec(van, {ups: {straps: 1}}), freight: {id: 'parcels', name: 'Parcels', frag: 5, col: R.C.orange}, pallets: 10})];
        }
        return o;
    };
    K.settleSide = function (G, mode, race) {
        const S = K.SIDE.find(s => s.id === mode), me = race.me;
        if (mode === 'forklift') {
            race.podium = me.fin ? me.pos : 6;
            race.score = me.fin ? [2200, 1400, 900, 500, 300, 150][race.podium - 1] + me.stack * 120 : 0;
        }
        const key = G.season + '-' + G.div + '-' + G.round, first = G.paid[mode] !== key, was = G.best[mode], best = race.score > was;
        const pay = first ? Math.round(S.pay(race) * Math.sqrt(R.DIVISIONS[G.div].pay)) : 0;
        if (best) G.best[mode] = race.score;
        if (race.score > 0 && first) { G.paid[mode] = key; G.cash += pay; G.fame += 1; }
        if (mode === 'caravan' && race.smashed >= 40) G.magnets.caravans = 1;
        if (mode === 'forklift' && race.podium === 1 && me.stack === 6) G.magnets.stack = 1;
        if (mode === 'endurance' && race.best >= 10) G.magnets.snake = 1;
        if (mode === 'express' && race.made >= 12) G.magnets.express = 1;
        return {score: race.score, pay, first, best, was};
    };

    /* ---------------------------------------------------------------- after the flag */
    const TH = ['', 'st', 'nd', 'rd', 'th', 'th', 'th'];
    K.settle = function (G, race, retired) {
        const me = race.me, t = race.w.t, D = R.DIVISIONS[G.div], order = race.order(), L = K.load(G), own = G.own[G.truck], c = me.cargo;
        const pos = retired ? order.length : order.indexOf(me) + 1, table = order.filter(v => v !== me).map(v => v.id);
        table.splice(pos - 1, 0, 'me');
        const res = {
            track: t, pos, retired, table, lines: [], pallets: c ? c.pallets : 0, cond: c ? c.cond : 1, truck: me.cond, hits: me.hits, honks: me.honks,
            coffees: me.used, best: me.bestLap, before: G.cash
        };
        const add = (label, n, note) => { if (n) { res.lines.push([label, Math.round(n * 100) / 100, note || '']); G.cash += n; } };

        add('Prize for ' + pos + TH[pos], retired ? 0 : R.PRIZE[pos - 1] * D.pay);
        if (c && L.offer) {
            const art = c.f.quirk === 'art', worth = art ? 1 + 3 * (1 - c.cond) : c.cond * c.value, full = c.pallets * L.offer.pay, label = 'Freight: ' + c.f.name.toLowerCase();
            res.freight = retired ? 0 : Math.round(full * worth);
            if (res.freight) add(label, res.freight, art ? 'Improved by ' + Math.round((worth - 1) * 100) + '%' : c.f.frag || c.f.quirk ? Math.round(worth * 100) + '% of ' + R.money(full) : c.pallets + ' pallets');
            else res.lines.push([label, 0, retired ? 'Not delivered' : 'Nothing left to deliver']);
            res.smashed = c.cond < 0.4 && !art;
            res.perfect = c.f.frag >= 4 && c.cond > 0.995 && !art && c.pallets >= 8;
            G.best.freight = Math.max(G.best.freight, res.freight);
            G.count.broken += c.broken;
            if (!retired && c.f.frag >= 4 && c.cond >= 0.9 && !art) G.count.careful++;
        }
        G.sponsors.forEach(id => {
            const s = R.sponsor(id), ok = !retired && s.ok(res);
            if (ok) add(s.name, Math.round(s.pay * Math.sqrt(D.pay)), s.goal);
            else res.lines.push([s.name, 0, 'Missed: ' + s.goal]);
        });
        add('Cash found on the road', me.cashed);
        add('Tolls', -4.5 * me.tolls, me.tolls + ' × $4.50');
        add('Fuel', -Math.min(Math.round((90 + me.spec.load * 5) * Math.sqrt(D.pay)), Math.max(0, G.cash)));
        const wages = R.CREW.filter(q => G.crew[q.id]).reduce((n, q) => n + q.wage, 0);
        add('Wages', -Math.min(wages, Math.max(0, G.cash)));
        const spare = Object.keys(G.own).filter(id => id !== G.truck);
        if (spare.length) add('Your other truck' + (spare.length > 1 ? 's' : ''), spare.reduce((n, id) => n + K.runPay(G, id), 0), spare.length + ' on contract runs');

        own.cond = Math.max(0.05, me.cond);
        if (G.crew.apprentice) {
            const r = Math.random();
            if (r < 0.45) { own.cond = Math.min(1, own.cond + 0.25); res.note = 'The apprentice fixed something. It might have been the right thing.'; }
            else if (r < 0.6) { own.cond = Math.max(0.05, own.cond - 0.08); res.note = 'The apprentice learned something. The truck did too.'; }
        }

        table.forEach((id, i) => { G.pts[id] += R.POINTS[i]; });
        G.count.races++;
        G.count.tolls += me.tolls;
        G.best.coffee = Math.max(G.best.coffee, me.used);
        if (me.bestLap && !(G.best.laps[t.id] <= me.bestLap)) { G.best.laps[t.id] = Math.round(me.bestLap * 100) / 100; res.record = true; }
        res.fame = retired ? 0 : [5, 3, 2, 1, 1, 0][pos - 1] + (res.perfect ? 1 : 0);
        G.fame += res.fame;
        if (!retired) {
            if (pos <= 3) { G.count.podiums++; G.magnets[t.id] = 1; }
            if (pos === 1) {
                G.count.wins++;
                G.wins[t.id] = (G.wins[t.id] || 0) + 1;
                if (c && c.f.id === 'tiles' && c.pallets === 34) G.magnets.tiles34 = 1;
                if (!c) G.magnets.bobtail = 1;
            }
            if (c && c.f.frag >= 4 && c.cond > 0.995 && c.f.quirk !== 'art' && c.pallets >= Math.min(22, K.maxPallets(G))) G.magnets.intact = 1;
            if (c && c.f.quirk === 'art' && c.cond < 0.05) G.magnets.masterpiece = 1;
        }
        if (race.banged) G.magnets.bang = 1;
        if (G.count.tolls >= 10) G.magnets.toll = 1;
        res.headline = K.headline(G, res, t, c);
        res.after = G.cash;
        G.round++;
        if (G.round >= K.calendar(G).length) res.season = K.endSeason(G);
        G.load.freight = null;
        return res;
    };
    K.headline = function (G, r, t, c) {
        const H = R.HEADLINES;
        const set = r.smashed && Math.random() < 0.7 ? H.smashed : r.perfect ? H.perfect : r.pos === 1 ? H.win : r.pos <= 3 ? H.podium : r.pos <= 5 ? H.mid : H.last;
        const word = {me: G.name === 'You' ? 'LOCAL DRIVER' : G.name.toUpperCase(), place: t.place.split(',')[0].toUpperCase(), pos: ['', 'FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH'][r.pos], cargo: c ? c.f.name.toUpperCase() : 'NOTHING'};
        return set[Math.floor(Math.random() * set.length)].replace(/\{(\w+)\}/g, (m, k) => word[k]);
    };
    K.standings = G => Object.keys(G.pts).sort((a, b) => G.pts[b] - G.pts[a] || (a === 'me' ? -1 : b === 'me' ? 1 : 0))
        .map(id => ({id, name: id === 'me' ? G.name : R.RIVALS.find(r => r.id === id).name, pts: G.pts[id]}));
    K.endSeason = function (G) {
        const table = K.standings(G), rank = table.findIndex(x => x.id === 'me') + 1, D = R.DIVISIONS[G.div];
        const pay = Math.round([15000, 8000, 5000, 2500, 1500, 1000][rank - 1] * D.pay), out = {table, rank, div: G.div, pay, won: rank === 1};
        G.cash += pay;
        if (rank === 1) {
            G.titles = Math.max(G.titles, G.div + 1);
            if (G.div === R.DIVISIONS.length - 1) { G.magnets.champ = 1; out.champion = true; } else { G.div++; out.up = R.DIVISIONS[G.div].name; }
        }
        G.season++;
        G.round = 0;
        Object.keys(G.pts).forEach(k => { G.pts[k] = 0; });
        return out;
    };

    /* ---------------------------------------------------------------- shopping */
    K.runPay = (G, id) => Math.round((260 + R.truck(id).price * 0.021) * Math.sqrt(R.DIVISIONS[G.div].pay) / 10) * 10;
    K.unlocked = (G, t) => !t.silly || !!G.own[t.id] || !!t.needs(G);
    K.repairCost = (G, id) => Math.ceil((1 - G.own[id].cond) * (520 + R.truck(id).price * 0.032) * (G.crew.mechanic ? 0.55 : 1));
    K.repair = function (G, id) {
        const c = K.repairCost(G, id);
        if (c < 1 || G.cash < c) return false;
        G.cash -= c;
        G.own[id].cond = 1;
        return true;
    };
    K.buyTruck = function (G, id) {
        const t = R.truck(id);
        if (G.own[id] || !K.unlocked(G, t) || G.cash < t.price) return false;
        G.cash -= t.price;
        G.own[id] = {ups: {}, cond: 1};
        G.truck = id;
        return true;
    };
    K.upgrade = function (G, uid) {
        const u = R.UPGRADES.find(x => x.id === uid), own = G.own[G.truck], l = own.ups[uid] || 0, c = R.upCost(u, l);
        if (l >= R.UP_MAX || G.cash < c) return false;
        G.cash -= c;
        own.ups[uid] = l + 1;
        return true;
    };
    K.buyTrailer = function (G) {
        const t = R.TRAILERS[G.trailer + 1];
        if (!t || G.cash < t.price) return false;
        G.cash -= t.price;
        G.trailer++;
        return true;
    };
    K.toggleSponsor = function (G, id) {
        const s = R.sponsor(id), i = G.sponsors.indexOf(id);
        if (i >= 0) { G.sponsors.splice(i, 1); return true; }
        if (G.fame < s.fame || G.sponsors.length >= K.slots(G)) return false;
        G.sponsors.push(id);
        return true;
    };
    /* Trucks and magnets earned since last asked. */
    K.news = function (G) {
        const out = [];
        R.TRUCKS.filter(t => t.silly && !G.told[t.id] && t.needs(G)).forEach(t => { G.told[t.id] = 1; out.push({kind: 'truck', t}); });
        R.MAGNETS.filter(m => G.magnets[m.id] && !G.told['m-' + m.id]).forEach(m => { G.told['m-' + m.id] = 1; out.push({kind: 'magnet', m}); });
        return out;
    };
    R.money = n => (n < 0 ? '-' : '') + '$' + (Math.abs(n) % 1 ? Math.abs(n).toFixed(2) : Math.abs(n).toString()).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
})(typeof globalThis !== 'undefined' ? globalThis : window);
