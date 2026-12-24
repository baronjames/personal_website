/* The rules. The whole game is one plain object, S, so it can be saved, loaded and played with nobody watching. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const D = FL.D, W = FL.W, clamp = FL.clamp, U = D.UNITS;
    const R = FL.R = {};
    const N = W.w * W.h;

    /* ---------------------------------------------------------------- bits and pieces */
    R.rnd = S => { S.rs = S.rs + 0x6D2B79F5 | 0; let t = Math.imul(S.rs ^ S.rs >>> 15, 1 | S.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    R.int = (S, a, b) => a + Math.floor(R.rnd(S) * (b - a + 1));
    R.pick = (S, l) => l[Math.floor(R.rnd(S) * l.length)];
    R.money = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    R.count = (n, u) => (D.CROWD.slice().reverse().find(q => n >= q[0]) || D.CROWD[0])[1] + ' ' + (n === 1 ? U[u].name : U[u].many);
    R.exact = (n, u) => n + ' ' + (n === 1 ? U[u].name : U[u].many);
    /* Lower case, except the bits that aren't. */
    R.low = s => s.toLowerCase().replace(/\bv8\b/g, 'V8').replace(/\bb-(double|triple)/g, 'B-$1');
    R.monthOf = S => Math.floor((S.week - 1) / 4) + 1;
    R.weekOf = S => (S.week - 1) % 4 + 1;
    R.date = S => 'Year ' + (Math.floor((S.week - 1) / 48) + 1) + ', month ' + (Math.floor((S.week - 1) / 4) % 12 + 1) + ', week ' + R.weekOf(S);
    R.me = S => S.players[0];
    R.hero = (S, id) => S.heroes[id];
    R.heroes = (S, p) => S.players[p].drivers.map(id => S.heroes[id]);
    R.place = (S, id) => S.places[id];
    R.owned = (S, p) => Object.values(S.places).filter(q => q.owner === p);
    R.cities = (S, p) => R.owned(S, p).filter(q => q.city);
    R.nameOf = p => (D.CITIES[p.id] || D.TOWNS[p.id]).name;
    /* Whose? Names ending in s don't get another one. */
    R.s = n => n + (/s$/i.test(n) ? '’' : '’s');
    R.info = id => D.CITIES[id] || D.TOWNS[id];
    R.tell = (S, p, text, o) => { if (p === 0) S.news.push(Object.assign({text, w: S.week}, o)); };

    const caches = new WeakMap();
    const C = S => { let c = caches.get(S); if (!c) caches.set(S, c = {fx: {}, occ: null}); return c; };
    R.dirty = S => { caches.set(S, {fx: {}, occ: null}); };

    /* Who and what is standing where. */
    R.occ = function (S) {
        const c = C(S);
        if (c.occ) return c.occ;
        const o = c.occ = {obj: new Map(), hero: new Map(), at: new Map()};
        Object.values(S.objs).forEach(q => o.obj.set(q.t, q));
        S.players.forEach(p => p.drivers.forEach(id => { const h = S.heroes[id]; (o.at.get(h.t) || o.at.set(h.t, []).get(h.t)).push(h); if (W.placeAt[h.t] < 0) o.hero.set(h.t, h); }));
        return o;
    };
    R.objAt = (S, t) => R.occ(S).obj.get(t);
    R.heroAt = (S, t) => R.occ(S).hero.get(t);
    R.herosAt = (S, t) => R.occ(S).at.get(t) || [];
    R.placeAt = (S, t) => { const i = W.placeAt[t]; return i < 0 ? null : S.places[W.places[i].id] || null; };

    /* ---------------------------------------------------------------- what a company has going for it */
    const WIDE = ['km', 'xpWeek', 'coldPay'];
    R.fx = function (S, p) {
        const c = C(S);
        if (c.fx[p]) return c.fx[p];
        const f = {cash: 0, fuel: 0, parts: 0, favour: 0};
        const add = (o, keys) => Object.keys(o || {}).forEach(k => { if (!keys || keys.includes(k)) f[k] = (f[k] || 0) + o[k]; });
        if (p < 0) return f;
        const P = S.players[p];
        add(D.STYLES[P.style].fx);
        add(D.MONTHS[S.month].fx);
        R.owned(S, p).forEach(q => {
            if (!q.city) { const d = D.TOWNS[q.id].fx; add(d, Object.keys(d).filter(k => k !== 'cash')); f.cash += (d.cash || 0) * (0.55 + 0.0045 * q.loyal); } else {
                if (q.built.special) add(D.CITIES[q.id].special.fx, WIDE);
                if (q.built.cargo) f.co = (f.co || 0) + 1;
                if (q.built.big) f.morale = (f.morale || 0) + 1;
            }
        });
        return c.fx[p] = f;
    };

    /* ---------------------------------------------------------------- what a driver has going for them */
    R.skill = (h, id) => { const s = h.skills.find(q => q.s === id); return s ? s.r : 0; };
    R.skillVal = function (h, id) { const r = R.skill(h, id); if (!r) return 0; const sp = D.DRIVERS[h.id].spec, v = D.SKILLS[id].per[r - 1]; return sp.skill === id ? D.SKILLS[id].flat ? v + (h.lvl >= 6 ? 1 : 0) * (id === 'hustleside' ? 100 : 1) : v * (1 + 0.05 * h.lvl) : v; };
    R.wearing = h => Object.values(h.gear).filter(Boolean);
    R.eff = function (S, h) {
        const f = R.fx(S, h.owner), d = D.DRIVERS[h.id], e = {hustle: h.prim.hustle, grit: h.prim.grit, charm: h.prim.charm, stamina: h.prim.stamina, km: 0, kmPct: 0, vision: 0, morale: 0, luck: 0, resist: 0, fuel: 0, cap: 0, pay: 0, coldPay: 0, fragile: 0, melee: 0, ranged: 0, shield: 0, hp: 0, recover: 0, xp: 0, coffee: 0, bush: 0, trick: 0, join: 0, network: 0, wage: 0, up: 0, deal: 0, cash: 0, cold: 0, floodproof: 0, refill: 0, favourOff: 0, fines: 0, union: 0, share: 0};
        const add = o => { for (const k in o) if (e[k] !== undefined) e[k] += o[k]; };
        const T = h.traits.map(t => D.TRAITS[t].fx);
        T.forEach(add);
        R.wearing(h).forEach(g => add(D.GEAR[g].fx));
        D.SETS.forEach(s => { if (s.parts.every(q => R.wearing(h).includes(q))) add(s.fx); });
        ['km', 'kmPct', 'morale', 'luck', 'charm', 'hustle', 'grit', 'cap', 'coldPay', 'bush', 'coffee', 'pay', 'wage', 'floodproof', 'favourOff'].forEach(k => { if (f[k]) e[k] += f[k]; });
        if (f.upkeep) e.up += f.upkeep;
        const v = id => R.skillVal(h, id);
        e.kmPct += v('linehaul'); e.bush += v('bush'); e.cap += v('loading'); e.fuel -= v('fuel'); e.pay += v('haggle'); e.melee += v('lean'); e.ranged += v('horn'); e.shield += v('bullbar'); e.recover += v('mechanic'); e.trick += v('yarns');
        e.vision += v('scout'); e.cash += v('hustleside'); e.morale += v('mates'); e.luck += v('dice'); e.coldPay += v('cold'); e.network += v('network'); e.xp += v('podcasts'); e.resist += v('skin');
        if (d.spec.cash) e.cash += d.spec.cash;
        if (T.some(t => t.odd)) e.luck += S.week & 1 ? 2 : -1;
        const home = W.byId[h.home] ? W.near(h.t, W.byId[h.home].t) : 0;
        if (T.some(t => t.homebody)) e.morale += home < 20 ? 1 : home > 42 ? -1 : 0;
        if (T.some(t => t.wanderer) && home > 32) { e.morale += 1; e.km += 200; }
        if (h.wash) e.morale += 1;
        if (h.pie >= S.week) e.morale += h.pieN || 1;
        const kinds = h.army.filter(Boolean);
        if (kinds.length === 1 && kinds[0].n >= 3) e.morale += 1;
        if (h.owner >= 0 && S.players[h.owner].broke) e.morale -= 2;
        e.pay += e.charm * 0.01;
        e.stamina = Math.max(0, e.stamina); e.charm = Math.max(0, e.charm);
        e.max = Math.round((10 * Math.max(1, e.stamina) + e.coffee) * (1 + v('caffeine')));
        e.kmPct += e.stamina * 0.01;
        e.flat = !!f.flat; e.heavy = !!f.heavy;
        if (e.flat) e.morale = 0;
        e.morale = clamp(e.morale, -3, 3); e.luck = clamp(e.luck, -3, 3); e.resist = clamp(e.resist, 0, 0.75);
        e.lvl = h.lvl; e.tricks = h.tricks; e.spec = d.spec.unit || null; e.specTrick = d.spec.trick || null;
        return e;
    };
    R.maxMp = function (S, h, e) { e = e || R.eff(S, h); let k = Infinity; h.army.forEach(q => { if (q) k = Math.min(k, U[q.u].km); }); if (k === Infinity) k = 3300; return Math.max(600, Math.round((k + e.km) * (1 + e.kmPct))); };
    R.capacity = function (S, h, e) { e = e || R.eff(S, h); let n = 0, c = e.cold; h.army.forEach(q => { if (q) { n += q.n * U[q.u].pal; c += q.n * (U[q.u].cold || 0); } }); n = Math.floor(n * (1 + e.cap)); return {all: n, cold: Math.min(n, Math.floor(c * (1 + e.cap)))}; };
    R.loadedOn = h => { let n = 0, c = 0; h.cargo.forEach(q => { n += q.n; if (q.kind === 'cold') c += q.n; }); return {all: n, cold: c}; };
    R.trucks = a => a.reduce((n, q) => n + (q ? q.n : 0), 0);
    R.rawPower = a => a.reduce((n, q) => n + (q ? q.n * U[q.u].val : 0), 0);
    R.power = function (S, army, e, extra) { const v = R.rawPower(army); if (!e) return v * Math.sqrt(1 + 0.03 * (extra || 0)); return v * Math.sqrt((1 + 0.05 * e.hustle) * (1 + 0.04 * (e.grit + (extra || 0)))) * (1 + 0.03 * e.morale + 0.03 * e.luck + (e.melee + e.shield) * 0.4 + Math.min(0.25, e.tricks.length * e.charm * 0.006)); };
    R.heroPower = (S, h) => R.power(S, h.army, R.eff(S, h));
    R.burn = (S, h, e) => h.army.reduce((n, q) => n + (q ? q.n * U[q.u].fuel : 0), 0.004) * Math.max(0.3, 1 + (e || R.eff(S, h)).fuel);

    /* ---------------------------------------------------------------- experience */
    const XP = [0, 0, 260, 600, 1050, 1650, 2400, 3300, 4400, 5700, 7200, 9000, 11100, 13600, 16500, 20000];
    R.xpFor = l => l < XP.length ? XP[l] : Math.round(20000 * Math.pow(1.2, l - 15));
    /* A level is not a year, but a year is a level for a while. Fifteen is twenty years in the chair. */
    R.years = l => l < 7 ? l : Math.round(l * 1.45 - 2);
    R.gain = function (S, h, n) {
        n = Math.round(n * (1 + R.eff(S, h).xp));
        if (n <= 0) return 0;
        h.xp += n;
        while (h.lvl < 30 && h.xp >= R.xpFor(h.lvl + 1)) {
            h.lvl++;
            const g = D.CLASSES[h.cls].grow, k = ['hustle', 'grit', 'charm', 'stamina'];
            let r = R.rnd(S) * 100, i = 0;
            while (i < 3 && r >= g[i]) { r -= g[i]; i++; }
            h.prim[k[i]]++;
            h.pend.push({lvl: h.lvl, prim: k[i], opts: R.skillOffer(S, h)});
        }
        return n;
    };
    R.skillOffer = function (S, h) {
        const likes = D.CLASSES[h.cls].likes, have = h.skills.filter(s => s.r < 3), full = h.skills.length >= D.SKILL_MAX, w = id => (likes[id] || 1) + (D.DRIVERS[h.id].spec.skill === id ? 5 : 0);
        const roll = l => { const T = l.reduce((n, q) => n + q[1], 0); let r = R.rnd(S) * T; for (const q of l) { r -= q[1]; if (r <= 0) return q[0]; } return l.length ? l[l.length - 1][0] : null; };
        const up = roll(have.map(s => [s.s, w(s.s) + 2])), fresh = full ? [] : Object.keys(D.SKILLS).filter(id => !R.skill(h, id)).map(id => [id, w(id)]);
        const a = up || roll(fresh), rest = up ? full ? have.filter(s => s.s !== a).map(s => [s.s, 1]) : fresh : fresh.filter(q => q[0] !== a), b = roll(rest);
        return [a, b].filter(Boolean);
    };
    R.learn = function (S, h, id) { const s = h.skills.find(q => q.s === id); if (s) { if (s.r >= 3) return false; s.r++; } else { if (h.skills.length >= D.SKILL_MAX) return false; h.skills.push({s: id, r: 1}); } h.mana = Math.min(Math.max(h.mana, 0), R.eff(S, h).max); return true; };

    /* ---------------------------------------------------------------- seeing */
    R.reveal = function (S, p, t, r) {
        const F = S.fog[p], x0 = t % W.w, y0 = (t / W.w) | 0, out = [], r2 = (r + 0.4) * (r + 0.4), q = Math.ceil(r);
        for (let y = Math.max(0, y0 - q); y <= Math.min(W.h - 1, y0 + q); y++) for (let x = Math.max(0, x0 - q); x <= Math.min(W.w - 1, x0 + q); x++) { const u = y * W.w + x; if (!F[u] && (x - x0) * (x - x0) + (y - y0) * (y - y0) <= r2) { F[u] = 1; out.push(u); } }
        return out;
    };
    R.vision = (S, h, e) => 5 + Math.max(-2, (e || R.eff(S, h)).vision);
    /* Can this company see what is happening there right now? */
    R.watching = function (S, p, t) {
        if (!S.fog[p][t]) return false;
        if (R.fx(S, p).dish) return true;
        return R.heroes(S, p).some(h => W.near(h.t, t) <= R.vision(S, h) + 2.5) || R.owned(S, p).some(q => W.near(W.byId[q.id].t, t) <= 8);
    };

    /* ---------------------------------------------------------------- getting about */
    R.inPlay = (S, t) => !S.mask || !!S.mask[t];
    R.flooded = (S, t) => S.closed[t] >= S.week;
    const DRIVE_BY = {toll: 1};
    R.costs = function (S, h, e) { e = e || R.eff(S, h); const b = 1 - Math.min(0.75, e.bush); return {terr: W.COST.map(c => c * b), road: [0, 100, Math.max(100, 140 * b), 170], wet: e.floodproof > 0}; };
    R.enter = function (S, c, t) { const r = W.road[t]; if (R.flooded(S, t)) { if (!c.wet) return Infinity; return 200; } return r ? c.road[r] : c.terr[W.terr[t]]; };
    /* Cheapest way from a driver to everywhere. known: only use what that company has seen, plus the highways in the atlas. */
    R.flood = function (S, h, o) {
        o = o || {};
        const c = R.costs(S, h), occ = R.occ(S), F = o.known ? S.fog[h.owner] : null, mask = S.mask;
        return FL.flood(h.t, t => { if (mask && !mask[t]) return Infinity; if (F && !F[t] && !W.road[t]) return Infinity; return R.enter(S, c, t); },
            t => { if (F && !F[t]) return false; const q = occ.obj.get(t), g = occ.hero.get(t); return !!g && g.id !== h.id || !!q && !DRIVE_BY[q.k]; }, o.limit);
    };
    /* Split a route into weeks: how many of its tiles are done this week, next week and so on. */
    R.weeks = function (S, h, route) {
        const e = R.eff(S, h), c = R.costs(S, h, e), max = R.maxMp(S, h, e), out = [];
        let mp = h.mp, w = 0, from = h.t;
        route.forEach(t => { const d = from % W.w !== t % W.w && ((from / W.w) | 0) !== ((t / W.w) | 0), k = R.enter(S, c, t) * (d ? 1.41 : 1); if (mp < k) { w++; mp = max; } mp -= k; out.push(w); from = t; });
        return out;
    };
    /* Anything that has to be sorted out before driving onto that tile? Anyone may drive through a town;
     * it only has to be sorted out if that's where you're going. */
    R.contact = function (S, h, t, through) {
        const g = R.heroAt(S, t), o = R.objAt(S, t), p = R.placeAt(S, t);
        if (g && g.id !== h.id) return g.owner === h.owner ? {k: 'mate', hero: g} : {k: 'hero', hero: g};
        if (o && o.k === 'mob') return {k: 'mob', obj: o};
        if (o && o.guard && !o.done) return {k: 'guard', obj: o};
        if (p && !through && R.held(S, h, p)) return {k: 'place', place: p};
        return null;
    };
    R.held = (S, h, p) => p.owner !== h.owner && (p.owner >= 0 || R.trucks(p.army) > 0);
    R.stepCost = function (S, h, t) { const d = h.t % W.w !== t % W.w && ((h.t / W.w) | 0) !== ((t / W.w) | 0); return R.enter(S, R.costs(S, h), t) * (d ? 1.41 : 1); };
    /* Drive one tile. Returns null if there isn't enough week left. */
    R.step = function (S, h, t) {
        const P = S.players[h.owner], e = R.eff(S, h), via = R.placeAt(S, t);
        let c = R.stepCost(S, h, t);
        if (c === Infinity) return null;
        // nobody spends the weekend in somebody else's driveway
        if (via && R.held(S, h, via) && h.mp - c < 145) return null;
        const need = R.burn(S, h, e) * c / 100, pump = R.pump(S, h.owner) * 1.25;
        if (P.res.fuel < need && P.res.cash < (need - P.res.fuel) * pump) { c *= 3; if (h.mp < c) return null; P.res.fuel = 0; } else { if (h.mp < c) return null; if (P.res.fuel >= need) P.res.fuel -= need; else { const buy = (need - P.res.fuel) * pump; P.res.cash -= buy; P.ledger.fuel = (P.ledger.fuel || 0) - buy; P.res.fuel = 0; } }
        const got = [], from = h.t;
        if (W.road[t] === 3 && W.road[from] !== 3) { const fee = R.fx(S, h.owner).ferry ? 0 : 35 * R.trucks(h.army) + 60; if (P.res.cash < fee) return null; P.res.cash -= fee; if (fee) got.push({k: 'ferry', fee}); }
        h.mp -= c; h.t = t; h.km += c * 0.385;
        const off = !W.road[t];
        if (off) h.cargo.forEach(q => { if (q.kind === 'fragile' && !e.fragile) q.cond = Math.max(0.4, (q.cond === undefined ? 1 : q.cond) - 0.02); });
        C(S).occ = null;
        const seen = R.reveal(S, h.owner, t, R.vision(S, h, e));
        // things that happen on the way through
        const o = R.objAt(S, t), p = R.placeAt(S, t);
        if (o && o.k === 'toll' && o.owner !== h.owner) {
            if (o.owner >= 0 && S.players[o.owner].alive && !R.truced(S, o.owner, h.owner)) { const fee = Math.min(P.res.cash, 60 + 8 * R.trucks(h.army)); P.res.cash -= fee; S.players[o.owner].res.cash += fee; got.push({k: 'toll', fee, to: o.owner}); R.tell(S, o.owner, P.short + ' paid ' + R.money(fee) + ' at your toll gantry.', {icon: 'cash'}); }
        }
        if (p) {
            R.deliver(S, h, p).forEach(q => got.push(q));
            if (p.owner < 0 && !R.trucks(p.army) && !(R.region(S, p.id) === false)) { R.capture(S, p, h.owner, 'sign', h); got.push({k: 'sign', place: p.id}); }
        }
        return {cost: c, seen, got};
    };

    /* ---------------------------------------------------------------- money */
    R.pump = (S, p) => S.fuelPrice * (S.shortage >= S.week ? 2.6 : 1) * (D.MONTHS[S.month].fuel || 1) * (p >= 0 && R.cities(S, p).some(q => q.built.bowser) ? 0.85 : 1);
    R.can = (P, cost) => Object.keys(cost).every(k => P.res[k] >= cost[k]);
    R.pay = (P, cost) => { if (!R.can(P, cost)) return false; Object.keys(cost).forEach(k => { P.res[k] -= cost[k]; }); return true; };
    R.costText = c => Object.keys(c).filter(k => c[k]).map(k => k === 'cash' ? R.money(c[k]) : c[k] + ' ' + (k === 'favour' ? c[k] === 1 ? 'favour' : 'favours' : k)).join(', ') || 'Free';
    const PRICE = [0.62, 1, 1.28];
    R.PRICES = [['Cut-throat', 'Earns 38% less. Loyalty climbs, and anyone undercutting you gets half as far.'], ['Fair', 'What it’s worth.'], ['Premium', 'Earns 28% more. Customers start asking around.']];
    R.cityIncome = function (S, q) {
        if (!q.city) return Math.round((D.TOWNS[q.id].fx.cash || 0) * (0.55 + 0.0045 * q.loyal));
        const size = D.CITIES[q.id].size;
        let n = 170 + 95 * size;
        if (S.players[q.owner] && S.players[q.owner].hq === q.id) n += 350;
        ['sales1', 'sales2', 'sales3', 'big'].forEach(b => { if (q.built[b]) n += D.BUILDINGS[b].fx.cash * (b === 'big' ? 1 : 0.8 + 0.08 * size); });
        if (q.built.special) n += D.CITIES[q.id].special.fx.cash || 0;
        n *= PRICE[q.price] * (0.55 + 0.0045 * q.loyal) * (q.excl >= S.week ? 1.2 : 1) * (1 + (D.MONTHS[S.month].fx.income || 0));
        return q.strike >= S.week ? 0 : Math.round(n);
    };
    R.wage = (S, h) => Math.round((45 + 22 * h.lvl) * Math.max(0.3, 1 + R.eff(S, h).wage));
    R.upkeep = (S, p) => { let n = 0; R.heroes(S, p).forEach(h => { const e = R.eff(S, h); h.army.forEach(q => { if (q) n += q.n * U[q.u].up * (1 + e.up); }); }); const f = 1 + (R.fx(S, p).upkeep || 0); R.owned(S, p).forEach(q => q.army.forEach(a => { if (a) n += a.n * U[a.u].up * 0.5 * f; })); return Math.round(n); };
    /* What a week brings in, as a list you can read. */
    R.books = function (S, p) {
        const P = S.players[p], f = R.fx(S, p), rows = [], add = (l, n) => { n = Math.round(n); if (n) rows.push([l, n]); };
        const cities = R.cities(S, p), towns = R.owned(S, p).filter(q => !q.city);
        const depots = cities.reduce((n, q) => n + R.cityIncome(S, q), 0) * (p ? P.boost : 1);
        add('Depots', depots); add('Towns', towns.reduce((n, q) => n + R.cityIncome(S, q), 0)); add('Drivers’ side hustles', R.heroes(S, p).reduce((n, h) => n + R.eff(S, h).cash, 0));
        add('Toll gantries', Object.values(S.objs).filter(o => o.k === 'toll' && o.owner === p).length * 180);
        add('Truck upkeep', -R.upkeep(S, p)); add('Wages', -R.heroes(S, p).reduce((n, h) => n + R.wage(S, h), 0));
        add('Price wars', -Object.keys(P.wars).reduce((n, id) => n + R.warCost(S, id), 0));
        const c = {fuel: f.fuel || 0, parts: f.parts || 0, favour: f.favour || 0};
        cities.forEach(q => { if (q.built.bowser) c.fuel += 5; if (q.built.special) { const s = D.CITIES[q.id].special.fx; c.parts += s.parts || 0; c.favour += s.favour || 0; } });
        return {rows, cash: rows.reduce((n, r) => n + r[1], 0), fuel: c.fuel, parts: c.parts, favour: c.favour};
    };

    /* ---------------------------------------------------------------- how much of the country is yours */
    R.weight = id => D.CITIES[id] ? D.CITIES[id].size * 2 + 1 : 1;
    R.region = (S, id) => S.places[id] ? true : false;
    R.share = function (S, p) { let all = 0, mine = 0; Object.values(S.places).forEach(q => { const w = R.weight(q.id); all += w; if (q.owner === p) mine += w; }); return mine / all * 100; };

    /* ---------------------------------------------------------------- depots */
    R.special = id => D.CITIES[id] && D.CITIES[id].special;
    R.buildCost = function (S, q, b) { const c = Object.assign({}, D.BUILDINGS[b].cost); if (b === 'cool' && R.fx(S, q.owner).coolHalf) c.cash = Math.round(c.cash / 2); return c; };
    R.canBuild = function (S, q, b) {
        const B = D.BUILDINGS[b], P = S.players[q.owner];
        if (q.built[b]) return {ok: false, why: 'Built'};
        if (B.need === 'pallet' && !R.holdsPallet(S, q)) return {ok: false, why: 'Needs the Golden Pallet', hide: true};
        const miss = (B.req || []).filter(r => !q.built[r]);
        if (miss.length) return {ok: false, why: 'Needs ' + miss.map(r => R.low(D.BUILDINGS[r].name)).join(' and ')};
        if (B.one && R.cities(S, q.owner).some(o => o.built[b])) return {ok: false, why: 'You already have one'};
        if (q.builtWk === S.week) return {ok: false, why: 'One job a week', busy: true};
        if (!R.can(P, R.buildCost(S, q, b))) return {ok: false, why: 'Can’t afford it', cost: true};
        return {ok: true};
    };
    R.build = function (S, q, b) {
        if (!R.canBuild(S, q, b).ok) return false;
        const P = S.players[q.owner], B = D.BUILDINGS[b];
        R.pay(P, R.buildCost(S, q, b));
        q.built[b] = 1; q.builtWk = S.week;
        if (B.unit) q.stock[B.unit] = (q.stock[B.unit] || 0) + U[B.unit].grow;
        if (B.need === 'pallet') { const h = R.holdsPallet(S, q); Object.keys(h.gear).forEach(k => { if (h.gear[k] === 'pallet') h.gear[k] = null; }); h.bag = h.bag.filter(g => g !== 'pallet'); S.flags.big = q.id; }
        if (b === 'cargo' && q.owner === 0) S.flags.co = 1;
        R.dirty(S);
        return true;
    };
    R.growth = (S, q, u) => { let g = U[u].grow; const m = 1 + ['gate1', 'gate2', 'gate3'].reduce((n, b) => n + (q.built[b] ? D.BUILDINGS[b].fx.grow : 0), 0) + (q.built.big ? 1 : 0); g *= m; if (D.MONTHS[S.month].grow === u) g *= 2; return g; };
    R.unitCost = function (S, q, u, times) {
        const f = R.fx(S, q.owner), base = U[u], heavy = base.tier >= 5 && !base.wild && f.heavy ? 0.12 : 0;
        let off = (f.dealAll || 0) + heavy;
        if (q.built) { if (q.built.shop1) off += 0.08; if (q.built.shop2) off += 0.08; if (q.built.special && D.CITIES[q.id].special.fx.deal) off += D.CITIES[q.id].special.fx.deal; }
        const here = q.id && W.byId[q.id] ? R.herosAt(S, W.byId[q.id].t).filter(h => h.owner === q.owner) : [];
        off += here.reduce((n, h) => Math.max(n, R.eff(S, h).deal), 0);
        const c = {};
        Object.keys(base.cost).forEach(k => { c[k] = k === 'cash' ? Math.round(base.cost.cash * (1 - Math.min(0.5, off)) / 5) * 5 * (times || 1) : base.cost[k] * (times || 1); });
        return c;
    };
    /* Put trucks in a row of five slots. Returns false if there is no room. */
    R.addTo = function (army, u, n) { let s = army.findIndex(q => q && q.u === u); if (s < 0) s = army.findIndex(q => !q); if (s < 0) return false; if (army[s]) army[s].n += n; else army[s] = {u, n}; return true; };
    R.fits = (army, u) => army.some(q => !q || q.u === u);
    R.buy = function (S, q, u, n, army) { n = Math.min(n, Math.floor(q.stock[u] || 0)); if (n < 1 || !R.fits(army, u)) return 0; if (!R.pay(S.players[q.owner], R.unitCost(S, q, u, n))) return 0; q.stock[u] -= n; R.addTo(army, u, n); R.dirty(S); return n; };
    R.most = function (S, q, u) { const c = R.unitCost(S, q, u), P = S.players[q.owner]; return Math.max(0, Math.min(Math.floor(q.stock[u] || 0), ...Object.keys(c).filter(k => c[k] > 0).map(k => Math.floor(P.res[k] / c[k])))); };
    R.fitCost = function (u, n) { const a = U[u], b = U[a.next], c = {}; Object.keys(b.cost).forEach(k => { const d = b.cost[k] - (a.cost[k] || 0); if (d > 0) c[k] = d * n; }); return c; };
    R.canFit = (q, u) => !!U[u].next && (q.built.shop2 || q.built.shop1 && U[u].tier <= 3);
    R.fit = function (S, q, army, slot) { const a = army[slot]; if (!a || !R.canFit(q, a.u) || !R.pay(S.players[q.owner], R.fitCost(a.u, a.n))) return false; const to = U[a.u].next; army[slot] = null; const other = army.find(x => x && x.u === to); if (other) other.n += a.n; else army[slot] = {u: to, n: a.n}; R.dirty(S); return true; };
    R.guardGrit = (S, q) => (q.built ? (q.built.gate1 ? 2 : 0) + (q.built.gate2 ? 2 : 0) + (q.built.gate3 ? 2 : 0) + (q.built.special && D.CITIES[q.id].special.fx.guard || 0) : 0) + (D.MONTHS[S.month].fx.guard || 0);
    R.dogs = q => q.built && q.built.gate1 ? {dogs: q.built.gate3 ? 2 : 1, bite: q.built.gate3 ? 38 : q.built.gate2 ? 26 : 14} : {dogs: 0};

    /* Learn whatever the depot teaches. */
    R.school = function (S, h, q) {
        const got = [], y = R.skill(h, 'yarns');
        if (!q.city) return got;
        [1, 2, 3].forEach(l => { if (q.built['train' + l]) q.school[l - 1].forEach(t => { if (!h.tricks.includes(t) && (l === 1 || y >= l)) { h.tricks.push(t); got.push(t); } }); });
        return got;
    };
    /* A driver pulls into one of their own places. */
    R.rest = function (S, h, q) {
        const got = R.school(S, h, q).map(t => ({k: 'trick', trick: t}));
        const s = q.city && q.built.special ? D.CITIES[q.id].special.fx : {}, e = R.eff(S, h);
        if (s.brew && h.mana < e.max) { h.mana = e.max; got.push({k: 'brew'}); }
        if (s.brew || s.pie) { h.pie = S.week; h.pieN = s.pie || 1; }
        if (q.id === 'BVI') { h.pie = S.week + 1; h.pieN = 2; got.push({k: 'pub'}); }
        return got;
    };

    /* ---------------------------------------------------------------- changing hands */
    R.capture = function (S, q, p, how, h) {
        const was = q.owner, P = S.players[p];
        q.owner = p;
        q.loyal = how === 'price' ? 45 : how === 'buy' ? 70 : how === 'sign' ? 65 : R.fx(S, p).rough ? 30 : 42;
        q.price = 1; q.excl = 0; q.strike = 0; q.since = S.week; q.crewBeat = 0;
        S.players.forEach(o => { if (o.i === p) delete o.wars[q.id]; });
        if (was >= 0) { if (S.players[was].hq === q.id) { const next = R.cities(S, was)[0]; S.players[was].hq = next ? next.id : null; } S.players[was].rel[p] = (S.players[was].rel[p] || 0) - (how === 'fight' ? 25 : how === 'price' ? 18 : 0); }
        if (!P.hq && q.city) P.hq = q.id;
        const loot = R.fx(S, p).loot || 0;
        if (loot && how !== 'start') P.res.cash += loot;
        if (q.city && !q.built.counter) q.built.counter = 1;
        if (q.city && !q.built.lot1) { q.built.lot1 = 1; q.stock.ute = (q.stock.ute || 0) + 2; }
        R.dirty(S);
        R.reveal(S, p, W.byId[q.id].t, q.city ? 8 : 6);
        P.taken = (P.taken || 0) + 1;
        const nm = R.nameOf(q);
        if (was === 0) R.tell(S, 0, how === 'price' ? R.s(nm) + ' customers have gone over to ' + P.name + '.' : how === 'buy' ? 'You sold ' + nm + ' to ' + P.name + '.' : P.name + ' has taken ' + nm + '.', {icon: 'bad', t: W.byId[q.id].t});
        else if (p !== 0 && S.fog[0][W.byId[q.id].t]) R.tell(S, 0, P.name + (how === 'sign' ? ' signed up ' : how === 'buy' ? ' bought ' : how === 'price' ? ' undercut its way into ' : ' has taken ') + nm + (was > 0 ? ' from ' + S.players[was].name : '') + '.', {icon: 'rival', t: W.byId[q.id].t});
        if (h) { h.towns = (h.towns || 0) + 1; }
        if (was >= 0) R.checkOut(S, was);
        return loot;
    };
    /* No depots and nobody on the road means you're done. */
    R.checkOut = function (S, p) {
        const P = S.players[p];
        if (!P.alive || R.cities(S, p).length || P.drivers.length) return;
        R.knockOut(S, p);
    };
    R.knockOut = function (S, p) {
        const P = S.players[p];
        P.alive = false;
        R.owned(S, p).forEach(q => { q.owner = -1; q.loyal = 50; });
        P.drivers.slice().forEach(id => R.sendHome(S, S.heroes[id], true));
        S.players.forEach(o => { Object.keys(o.wars).forEach(k => { if (S.places[k].owner < 0) delete o.wars[k]; }); });
        Object.values(S.objs).forEach(o => { if (o.owner === p) o.owner = -1; });
        P.out = S.week;
        R.dirty(S);
        if (p) R.tell(S, 0, P.name + ' has shut its doors. The sign is in a skip.', {icon: 'good', big: true});
    };

    /* ---------------------------------------------------------------- price wars, buyouts, exclusives, truces */
    R.truced = (S, a, b) => a >= 0 && b >= 0 && (S.players[a].truce[b] || 0) >= S.week;
    R.reachOf = function (S, p, id) { let best = Infinity, from = null; R.cities(S, p).forEach(q => { const d = W.dist(q.id, id); if (d < best) { best = d; from = q; } }); return {d: best, from}; };
    R.WAR_RANGE = 2700;
    R.warCost = (S, id) => D.CITIES[id] ? 180 + 90 * D.CITIES[id].size : 140;
    R.canWar = function (S, p, id) {
        const q = S.places[id], P = S.players[p];
        if (!q || q.owner < 0 || q.owner === p) return {ok: false, why: 'Nobody there to undercut'};
        if (P.wars[id]) return {ok: false, why: 'Already undercutting', on: true};
        if (R.truced(S, p, q.owner)) return {ok: false, why: 'You have a truce'};
        if (q.excl >= S.week) return {ok: false, why: 'They have an exclusive contract until week ' + q.excl};
        if (R.reachOf(S, p, id).d > R.WAR_RANGE) return {ok: false, why: 'Too far from any of your depots'};
        if (Object.keys(P.wars).length >= 1 + Math.floor(R.cities(S, p).length / 2)) return {ok: false, why: 'You’re already undercutting as much as you can handle'};
        if (P.res.cash < R.warCost(S, id)) return {ok: false, why: 'Can’t afford it'};
        return {ok: true};
    };
    R.war = function (S, p, id) {
        const P = S.players[p];
        if (P.wars[id]) { delete P.wars[id]; return false; }
        if (!R.canWar(S, p, id).ok) return false;
        P.wars[id] = {since: S.week};
        const q = S.places[id], O = S.players[q.owner];
        O.rel[p] = (O.rel[p] || 0) - 15;
        if (q.owner === 0) R.tell(S, 0, P.name + ' is undercutting you in ' + R.nameOf(q) + '. “' + R.pick(S, D.RIVALS[P.id].war) + '”', {icon: 'war', t: W.byId[id].t, big: true});
        return true;
    };
    /* How far loyalty moves next week, and why. */
    R.drift = function (S, q) {
        const why = [], add = (n, t) => { if (n) why.push([Math.round(n * 10) / 10, t]); };
        if (q.owner < 0) return {n: 0, why};
        if (q.excl >= S.week) return {n: 0, why: [[0, 'Exclusive contract']], held: true};
        add(3, 'Habit');
        if (q.city) add((q.built.sales1 ? 1 : 0) + (q.built.sales2 ? 1 : 0) + (q.built.sales3 ? 2 : 0), 'Sales office');
        add([5, 0, -5][q.price], ['Cut-throat prices', '', 'Premium prices'][q.price]);
        const here = R.herosAt(S, W.byId[q.id].t).filter(h => h.owner === q.owner);
        if (here.length) add(2 + Math.floor(Math.max(...here.map(h => R.eff(S, h).charm)) / 3), 'A driver in town');
        S.players.forEach(P => { if (P.alive && P.wars[q.id]) { const from = R.reachOf(S, P.i, q.id).from, s = from ? (from.built.sales1 ? 1 : 0) + (from.built.sales2 ? 2 : 0) + (from.built.sales3 ? 3 : 0) : 0; add(-(8 + s) * (q.price === 0 ? 0.5 : 1), P.name + ' undercutting'); } });
        return {n: why.reduce((n, w) => n + w[0], 0), why};
    };
    R.worthOf = function (S, q) { let n = q.city ? 2400 + 1000 * D.CITIES[q.id].size : 1300 + (D.TOWNS[q.id].fx.cash || 250) * 2; if (q.city) Object.keys(q.built).forEach(b => { n += (D.BUILDINGS[b].cost.cash || 0) * 0.55; }); return n; };
    R.quote = function (S, p, q, h) {
        const off = 1 - (h ? R.eff(S, h).network : 0);
        if (q.owner < 0) return Math.round((R.worthOf(S, q) * 0.45 + R.rawPower(q.army) * 26) * off / 50) * 50;
        return Math.round(R.worthOf(S, q) * (1.15 + q.loyal / 55) * off / 50) * 50;
    };
    /* Would they sell? Owners in trouble are easier to talk to. */
    R.canBuyout = function (S, p, q, h) {
        const P = S.players[p], price = R.quote(S, p, q, h);
        if (q.owner === p) return {ok: false, why: 'It’s yours', price};
        if (q.owner >= 0) {
            if (q.excl >= S.week) return {ok: false, why: 'They have an exclusive contract until week ' + q.excl, price};
            if (S.players[q.owner].hq === q.id && R.cities(S, q.owner).length > 1) return {ok: false, why: 'They won’t sell their headquarters', price};
            if (R.cities(S, q.owner).length === 1 && q.city) return {ok: false, why: 'It’s all they’ve got. Make an offer for the whole company instead', price};
            if (q.loyal > 72 && S.players[q.owner].res.cash > 1500) return {ok: false, why: 'Business is too good there. Loyalty has to be under 72', price};
            if (P.res.favour < 1) return {ok: false, why: 'You need a favour to get a meeting', price};
        } else if (!h) return {ok: false, why: 'Send a driver', price};
        if (P.res.cash < price) return {ok: false, why: 'Can’t afford it', price};
        return {ok: true, price};
    };
    R.buyout = function (S, p, q, h) {
        const c = R.canBuyout(S, p, q, h);
        if (!c.ok) return false;
        const P = S.players[p];
        P.res.cash -= c.price;
        if (q.owner >= 0) { P.res.favour -= 1; S.players[q.owner].res.cash += c.price; }
        if (q.owner < 0 && q.city) q.army = q.army.map(a => a && Math.floor(a.n / 2) > 0 ? {u: a.u, n: Math.floor(a.n / 2)} : null); else if (q.owner < 0) q.army = [null, null, null, null, null];
        R.capture(S, q, p, 'buy', h);
        return true;
    };
    R.takeoverPrice = (S, o) => Math.round((R.owned(S, o).reduce((n, q) => n + R.worthOf(S, q) * (1 + q.loyal / 80), 0) + R.heroes(S, o).reduce((n, h) => n + R.rawPower(h.army) * 40 + 400 * h.lvl, 0)) * 1.15 / 100) * 100;
    R.canTakeover = function (S, p, o) {
        const price = R.takeoverPrice(S, o), a = R.share(S, p), b = R.share(S, o);
        if (!S.players[o].alive) return {ok: false, why: 'They’re gone', price};
        if (b * 2.5 > a) return {ok: false, why: 'You need to be two and a half times their size', price};
        if (S.players[p].res.favour < 3) return {ok: false, why: 'Needs 3 favours', price};
        if (S.players[p].res.cash < price) return {ok: false, why: 'Can’t afford it', price};
        return {ok: true, price};
    };
    /* Buy the lot: depots, trucks, drivers and the person in charge. */
    R.takeover = function (S, p, o) {
        const c = R.canTakeover(S, p, o);
        if (!c.ok) return false;
        const P = S.players[p], O = S.players[o];
        P.res.cash -= c.price; P.res.favour -= 3;
        const crew = O.drivers.slice();
        crew.forEach(id => { const h = S.heroes[id]; h.owner = p; P.drivers.push(id); });
        O.drivers = [];
        R.owned(S, o).forEach(q => { q.owner = p; q.loyal = Math.min(q.loyal, 60); q.price = 1; });
        P.res.parts += O.res.parts; P.res.fuel += O.res.fuel;
        O.alive = false; O.out = S.week;
        Object.keys(P.wars).forEach(k => { if (S.places[k].owner === p) delete P.wars[k]; });
        Object.values(S.objs).forEach(q => { if (q.owner === o) q.owner = p; });
        R.dirty(S);
        return true;
    };
    R.exclCost = (S, q) => ({cash: q.city ? 300 + 200 * D.CITIES[q.id].size : 300, favour: Math.max(1, (q.city ? 3 : 2) - (R.fx(S, q.owner).favourOff || 0) - (R.heroes(S, q.owner).some(h => R.eff(S, h).favourOff > (R.fx(S, q.owner).favourOff || 0)) ? 1 : 0))});
    R.exclusive = function (S, q) { if (q.excl >= S.week || !R.pay(S.players[q.owner], R.exclCost(S, q))) return false; q.excl = S.week + 9; q.loyal = Math.max(q.loyal, 80); S.players.forEach(o => { delete o.wars[q.id]; }); return true; };
    R.truceCost = (S, p, o) => ({favour: 1, cash: Math.round((300 + Math.min(160, Math.max(0, -(S.players[o].rel[p] || 0))) * 22) / 10) * 10});
    R.likesTruce = function (S, p, o) { const O = S.players[o], rel = O.rel[p] || 0, a = R.strength(S, p), b = R.strength(S, o); return rel / 100 + clamp((a / Math.max(1, b) - 0.9) * 0.8, -0.6, 0.9) + (O.res.cash < 800 ? 0.2 : 0) - (O.style === 'cowboy' ? 0.15 : 0) - (R.share(S, p) > S.goal * 0.75 ? 0.6 : 0) > -0.12; };
    R.truce = function (S, a, b, weeks) { const w = S.week + (weeks || 8) - 1; S.players[a].truce[b] = w; S.players[b].truce[a] = w; [[a, b], [b, a]].forEach(q => { Object.keys(S.players[q[0]].wars).forEach(k => { if (S.places[k].owner === q[1]) delete S.players[q[0]].wars[k]; }); }); };
    R.strength = (S, p) => R.heroes(S, p).reduce((n, h) => n + R.heroPower(S, h), 0) + R.owned(S, p).reduce((n, q) => n + R.rawPower(q.army), 0);

    /* ---------------------------------------------------------------- freight */
    R.goodsFor = function (S, q, cold) { const k = Object.keys(D.GOODS).filter(g => cold ? D.GOODS[g].kind === 'cold' : D.GOODS[g].kind !== 'cold'); return R.pick(S, k); };
    R.makeLoad = function (S, q, o) {
        o = o || {};
        const size = q.city ? D.CITIES[q.id].size : 1, list = Object.values(S.places).filter(p => { if (p.id === q.id) return false; const d = W.dist(q.id, p.id); return d < Infinity && d > 700 && d < 6500; });
        if (!list.length) return null;
        const w = list.map(p => { const d = W.dist(q.id, p.id); return (p.city ? 3 : 1) * (d < 1200 ? 0.7 : d < 3600 ? 1.5 : 0.45); });
        let r = R.rnd(S) * w.reduce((a, b) => a + b, 0), i = 0;
        while (i < w.length - 1 && r > w[i]) { r -= w[i]; i++; }
        const to = o.to || list[i].id, g = o.g || R.goodsFor(S, q, o.cold), kind = D.GOODS[g].kind, d = W.dist(q.id, to) / 100;
        const n = o.n || Math.max(2, Math.round((R.int(S, 2, 7) + size * R.rnd(S) * 1.6 + Math.min(44, S.week * 0.6) * R.rnd(S)) * (q.built && q.built.ware1 ? 1.25 : 1)));
        const pay = Math.round((60 + Math.pow(n, 0.86) * d * 4.2 * D.KINDS[kind].pay * (0.88 + R.rnd(S) * 0.26)) * (o.pay || 1) / 5) * 5;
        return {id: ++S.ids, g, kind, n, from: q.id, to, pay, w: S.week, by: S.week + (o.weeks || 5), gov: o.gov || 0, client: o.client || null};
    };
    R.freshLoads = function (S, q) {
        const size = D.CITIES[q.id].size, cap = 3 + Math.ceil(size / 2) + (q.built.ware1 ? 2 : 0) + (q.built.ware2 ? 1 : 0), sp = q.built.special ? D.CITIES[q.id].special.fx : {};
        q.freight = q.freight.filter(c => c.by >= S.week);
        if (q.strike >= S.week) return;
        let n = 1 + (R.rnd(S) < size * 0.18 ? 1 : 0) + (q.built.ware1 ? 1 : 0) + (q.built.ware2 ? 1 : 0) + (sp.docks || 0);
        while (n-- > 0 && q.freight.length < cap + (sp.docks || 0)) { const c = R.makeLoad(S, q, {cold: R.rnd(S) < 0.07}); if (c) q.freight.push(c); }
        const cold = (q.built.cool ? 1 : 0) + (sp.coldDocks || 0);
        for (let k = 0; k < cold && q.freight.filter(c => c.kind === 'cold').length < 3; k++) { const c = R.makeLoad(S, q, {cold: true}); if (c) q.freight.push(c); }
    };
    /* What it pays if it turned up now, after everyone has had their cut. */
    R.payFor = function (S, h, c, when) {
        const e = R.eff(S, h), f = R.fx(S, h.owner), age = (when || S.week) - c.w;
        let m = 1 + e.pay + (f.co ? 0.08 + 0.02 * f.co : 0);
        if (c.kind === 'cold') m += e.coldPay;
        if (c.kind === 'fragile') m *= c.cond === undefined ? 1 + e.fragile : c.cond * (1 + e.fragile);
        if (c.kind === 'rush' && age > 2) m *= 0.5;
        if ((when || S.week) > c.due) m *= 0.5;
        return Math.round(c.pay * m / 5) * 5;
    };
    R.canLoad = function (S, h, c, q) {
        if (q && q.owner >= 0 && q.owner !== h.owner && !c.gov) return {ok: false, why: 'Their customers, their freight'};
        const cap = R.capacity(S, h), on = R.loadedOn(h);
        if (on.all + c.n > cap.all) return {ok: false, why: 'Needs ' + c.n + ' pallets, room for ' + Math.max(0, cap.all - on.all)};
        if (c.kind === 'cold' && on.cold + c.n > cap.cold) return {ok: false, why: 'Needs ' + c.n + ' refrigerated, room for ' + Math.max(0, cap.cold - on.cold)};
        return {ok: true};
    };
    R.loadUp = function (S, h, q, c) {
        if (!R.canLoad(S, h, c, q).ok) return false;
        q.freight.splice(q.freight.indexOf(c), 1);
        c.due = Math.max(c.gov ? c.by : 0, S.week + Math.ceil(W.dist(q.id, c.to) / 2300) + 2);
        if (c.kind === 'fragile') c.cond = 1;
        h.cargo.push(c);
        return true;
    };
    R.unload = function (S, h, q, c) { const i = h.cargo.indexOf(c); if (i < 0) return false; h.cargo.splice(i, 1); if (!c.pax) { c.by = Math.max(c.by, S.week + 2); q.freight.push(c); } return true; };
    /* Hand over anything addressed here. */
    R.deliver = function (S, h, q) {
        const out = [];
        h.cargo.slice().forEach(c => {
            if (c.to !== q.id) return;
            h.cargo.splice(h.cargo.indexOf(c), 1);
            const P = S.players[h.owner];
            if (c.pax) { h.runs++; const xp = R.gain(S, h, 260 + 12 * W.dist(c.from, c.to) / 100 * 0.5); P.res.favour += 1; out.push({k: 'pax', c, xp}); return; }
            const pay = R.payFor(S, h, c), xp = R.gain(S, h, 25 + pay * 0.2), late = S.week > c.due;
            P.res.cash += pay; P.ledger.freight = (P.ledger.freight || 0) + pay; P.moved = (P.moved || 0) + c.n; P.earned = (P.earned || 0) + pay;
            if (c.gov) { P.res.favour += c.gov; P.gov = (P.gov || 0) + 1; }
            h.runs++;
            if (q.owner === h.owner) q.loyal = Math.min(100, q.loyal + 2);
            out.push({k: 'paid', c, pay, xp, late});
        });
        return out;
    };
    /* The best armful to pick up here: choose a direction, then everything on the way that fits. */
    R.bestLoad = function (S, h, q) {
        const e = R.eff(S, h), cap = R.capacity(S, h, e), on = R.loadedOn(h), list = q.freight.filter(c => q.owner < 0 || q.owner === h.owner || c.gov), mp = R.maxMp(S, h, e);
        let best = null;
        const seen = {};
        list.forEach(c0 => {
            if (seen[c0.to]) return;
            seen[c0.to] = 1;
            const D0 = W.dist(q.id, c0.to), way = list.filter(c => W.dist(q.id, c.to) + W.dist(c.to, c0.to) <= D0 * 1.2 + 200).sort((a, b) => R.payFor(S, h, b) / b.n - R.payFor(S, h, a) / a.n);
            let n = on.all, k = on.cold, pay = 0;
            const take = [];
            way.forEach(c => { if (n + c.n > cap.all || c.kind === 'cold' && k + c.n > cap.cold) return; n += c.n; if (c.kind === 'cold') k += c.n; pay += R.payFor(S, h, c); take.push(c); });
            if (!take.length) return;
            const v = pay / (D0 / mp + 0.35);
            if (!best || v > best.v) best = {v, take, pay, to: c0.to, weeks: D0 / mp};
        });
        return best;
    };
    /* Leave behind whatever no longer fits. */
    R.trimLoad = function (S, h) { const cap = R.capacity(S, h), lost = []; for (;;) { const on = R.loadedOn(h); if (on.all <= cap.all && on.cold <= cap.cold) break; const list = h.cargo.filter(c => !c.pax && (on.all > cap.all || c.kind === 'cold')); if (!list.length) break; const c = list.sort((a, b) => a.pay - b.pay)[0]; h.cargo.splice(h.cargo.indexOf(c), 1); lost.push(c); } return lost; };

    /* ---------------------------------------------------------------- drivers come and go */
    R.makeHero = function (S, id, owner, t, o) {
        o = o || {};
        const d = D.DRIVERS[id], cl = D.CLASSES[d.cls], lvl = Math.max(o.lvl || 0, d.lvl), k = ['hustle', 'grit', 'charm', 'stamina'], prim = {};
        k.forEach((q, i) => { prim[q] = cl.start[i] + 1; });
        const h = {id, owner, t, cls: d.cls, lvl, xp: R.xpFor(lvl), prim, skills: Object.keys(d.skills).map(s => ({s, r: d.skills[s]})), traits: d.traits.slice(), tricks: [], gear: {}, bag: [], army: [null, null, null, null, null], cargo: [], home: d.home, mp: 0, mana: 0, wash: 0, pie: 0, runs: 0, km: 0, beat: 0, pend: [], seen: {}, hired: S.week};
        // the years they already have
        for (let l = 2; l <= lvl; l++) { let r = R.rnd(S) * 100, i = 0; while (i < 3 && r >= cl.grow[i]) { r -= cl.grow[i]; i++; } prim[k[i]]++; if (l % 2 === 0) { const s = R.skillOffer(S, h)[0]; if (s && (o.lvl || l > d.lvl || l > 6)) R.learn(S, h, s); } }
        if (d.cls === 'dispatcher' || h.skills.some(s => s.s === 'yarns')) h.tricks.push(R.pick(S, ['horn', 'double', 'hivis', 'pep']));
        if (d.spec.trick) h.tricks.push(d.spec.trick);
        S.heroes[id] = h;
        if (owner >= 0) S.players[owner].drivers.push(id);
        R.dirty(S);
        h.mana = R.eff(S, h).max; h.mp = R.maxMp(S, h);
        return h;
    };
    R.hireCost = function (S, id, q) { const h = S.heroes[id], lvl = h ? h.lvl : D.DRIVERS[id].lvl; let c = 900 + 230 * lvl + (lvl > 9 ? 1800 : 0); if (q && q.built.special && D.CITIES[q.id].special.fx.fifo) c *= 0.5; return {cash: Math.round(c / 50) * 50}; };
    R.maxDrivers = (S, p) => Math.min(8, 2 + R.cities(S, p).length);
    R.canHire = function (S, p, id, q) { if (!q.built.crib) return {ok: false, why: 'Needs a crib room'}; if (S.players[p].drivers.length >= R.maxDrivers(S, p)) return {ok: false, why: 'You can’t manage more than ' + R.maxDrivers(S, p) + ' drivers yet. More depots, more drivers'}; if (!R.can(S.players[p], R.hireCost(S, id, q))) return {ok: false, why: 'Can’t afford it'}; return {ok: true}; };
    R.hire = function (S, p, id, q) {
        if (!R.canHire(S, p, id, q).ok) return null;
        const P = S.players[p], t = W.byId[q.id].t, fifo = q.built.special && D.CITIES[q.id].special.fx.fifo;
        R.pay(P, R.hireCost(S, id, q));
        P.hires = P.hires.filter(x => x !== id);
        P.bench = P.bench.filter(b => b.id !== id);
        S.pool = S.pool.filter(x => x !== id);
        let h = S.heroes[id];
        if (h) { h.owner = p; h.t = t; P.drivers.push(id); h.wash = 0; if (!R.trucks(h.army)) R.addTo(h.army, 'ute', 3 + Math.floor(h.lvl / 3)); } else {
            h = R.makeHero(S, id, p, t, fifo ? {lvl: D.DRIVERS[id].lvl + 1} : {});
            const v = 26 + 13 * h.lvl, spec = D.DRIVERS[id].spec.unit, small = v > 90 ? ['van', 'rigid'] : ['ute', 'van'], u = spec && U[spec].val * 2 <= v * 1.6 ? U[spec].base || spec : small[1];
            R.addTo(h.army, u, Math.max(1, Math.round(v * 0.62 / U[u].val)));
            if (u !== small[0]) R.addTo(h.army, small[0], Math.max(1, Math.round(v * 0.38 / U[small[0]].val)));
        }
        R.dirty(S);
        h.mp = R.maxMp(S, h); h.mana = R.eff(S, h).max;
        R.rest(S, h, q);
        R.reveal(S, p, t, R.vision(S, h));
        return h;
    };
    /* Off the road for now. gone: nobody keeps a spot for them. */
    R.sendHome = function (S, h, gone) {
        const P = S.players[h.owner];
        if (P) { P.drivers = P.drivers.filter(id => id !== h.id); if (!gone) P.bench.push({id: h.id, w: S.week}); }
        h.army = [null, null, null, null, null]; h.cargo = []; h.owner = -1; h.route = null; h.t = -1; h.mp = 0;
        if (gone && !D.DRIVERS[h.id].boss) S.pool.push(h.id);
        R.dirty(S);
        if (P) R.checkOut(S, P.i);
    };

    /* ---------------------------------------------------------------- gear */
    R.slotsFor = s => s === 'dash' || s === 'cab' ? [s + '1', s + '2'] : [s];
    R.give = function (S, h, g) { const s = R.slotsFor(D.GEAR[g].slot).find(k => !h.gear[k]); if (s) h.gear[s] = g; else h.bag.push(g); if (g === 'pallet') S.flags.palletOut = h.id; };
    R.wear = function (h, g) { const i = h.bag.indexOf(g); if (i < 0) return false; const S2 = R.slotsFor(D.GEAR[g].slot), s = S2.find(k => !h.gear[k]) || S2[0]; h.bag.splice(i, 1); if (h.gear[s]) h.bag.push(h.gear[s]); h.gear[s] = g; return true; };
    R.takeOff = function (h, s) { if (!h.gear[s]) return false; h.bag.push(h.gear[s]); h.gear[s] = null; return true; };
    R.gearPrice = g => [0, 700, 1500, 3200, 6500, 0][D.GEAR[g].rank];
    R.rollGear = function (S, rank) { const have = new Set(); Object.values(S.heroes).forEach(h => { R.wearing(h).concat(h.bag).forEach(g => have.add(g)); }); Object.values(S.objs).forEach(o => { if (o.gear) have.add(o.gear); (o.sale || []).forEach(g => have.add(g)); }); const l = Object.keys(D.GEAR).filter(g => D.GEAR[g].rank === rank && !D.GEAR[g].quest), f = l.filter(g => !have.has(g)); return R.pick(S, f.length ? f : l); };

    /* ---------------------------------------------------------------- showdowns */
    /* Every depot has a yard crew. They'll stand up for the place, but they won't leave it. */
    R.crewValue = function (S, q) {
        if (!q.city || q.owner < 0 || q.crewBeat === S.week) return 0;
        const b = q.built, P = S.players[q.owner], new4 = Math.min(1, (S.week - (q.since || -9) + 1) / 5);
        return ((P.hq === q.id ? 130 : 40) + Math.min(S.week, 60) * (P.hq === q.id ? 7.5 : 2.8) + (b.gate1 ? 80 : 0) + (b.gate2 ? 160 : 0) + (b.gate3 ? 300 : 0)) * new4;
    };
    R.crew = function (S, q) {
        const v = R.crewValue(S, q), out = [], put = (u, x) => { const n = Math.round(x / U[u].val); if (n > 0) out.push({u, n}); };
        if (v < 6) return out;
        if (v < 70) { put('ute', v * 0.5); put('van', v * 0.5); } else if (v < 240) { put('ute', v * 0.25); put('van', v * 0.4); put('rigid', v * 0.35); } else { put('van', v * 0.35); put('rigid', v * 0.35); put('semi', v * 0.3); }
        return out;
    };
    /* Who is next to be dealt with at a depot: drivers in the yard first, then whoever is left on the gate. */
    R.defender = function (S, q) { const t = W.byId[q.id].t, hs = R.herosAt(S, t).filter(h => h.owner === q.owner).sort((a, b) => R.heroPower(S, b) - R.heroPower(S, a)); if (hs.length && R.trucks(hs[0].army)) return {hero: hs[0]}; if (hs.length) return {hero: hs[0], empty: true}; if (R.trucks(q.army) || R.crew(S, q).length) return {place: q}; return null; };
    R.showdown = function (S, h, foe) {
        // foe: {hero}, {place}, or {obj}
        const t = foe.hero ? foe.hero.t : foe.place ? W.byId[foe.place.id].t : foe.obj.t, q = R.placeAt(S, t);
        const mine = {army: h.army, eff: Object.assign(R.eff(S, h), {coffee: h.mana}), name: D.DRIVERS[h.id].name, hero: h.id, owner: h.owner};
        let them;
        if (foe.hero) them = {army: foe.hero.army, eff: Object.assign(R.eff(S, foe.hero), {coffee: foe.hero.mana}), name: D.DRIVERS[foe.hero.id].name, hero: foe.hero.id, owner: foe.hero.owner};
        else if (foe.place) them = {army: foe.place.army.slice(), eff: {morale: foe.place.built && foe.place.built.crib ? 1 : 0}, name: foe.place.owner >= 0 ? R.nameOf(foe.place) + ' depot' : 'The locals', owner: foe.place.owner};
        else { const g = foe.obj.k === 'mob' ? foe.obj : foe.obj.guard; them = {army: R.spread(g.u, g.n), eff: {}, name: U[g.u].many, owner: -1}; }
        if (q && (foe.place || foe.hero && foe.hero.owner === q.owner)) Object.assign(them, {guard: R.guardGrit(S, q)}, R.dogs(q));
        const crew = [];
        if (foe.place) R.crew(S, foe.place).forEach(c => { const s = them.army.findIndex(a => !a); if (s >= 0) { them.army[s] = c; crew.push(s); } });
        const B = new FL.Battle([mine, them], {seed: Math.floor(R.rnd(S) * 1e9), terrain: W.terr[t], blocks: undefined});
        B.meta = {a: h.id, hero: foe.hero ? foe.hero.id : null, place: foe.place ? foe.place.id : q ? q.id : null, siege: !!foe.place || !!(q && foe.hero), obj: foe.obj ? foe.obj.id : null, t, crew};
        B.before = [R.rawPower(mine.army), R.rawPower(them.army)];
        return B;
    };
    /* Wild ones turn up in two or three bunches. */
    R.spread = function (u, n) { const k = n >= 24 ? 4 : n >= 9 ? 3 : n >= 4 ? 2 : 1, a = [null, null, null, null, null]; for (let i = 0; i < k; i++) a[i] = {u, n: Math.floor(n / k) + (i < n % k ? 1 : 0)}; return a; };
    R.comeBack = function (S, army, lost, pct, e) { const back = []; lost.forEach(l => { const x = l.n * pct, n = Math.min(l.n, Math.floor(x) + (R.rnd(S) < x % 1 ? 1 : 0)); if (n > 0) { if (army[l.slot]) army[l.slot].n += n; else army[l.slot] = {u: l.u, n}; back.push({u: l.u, n}); } }); return back; };
    /* Apply a finished showdown to the world. */
    R.settle = function (S, B) {
        const m = B.meta, h = S.heroes[m.a], g = m.hero ? S.heroes[m.hero] : null, L = [B.left(0), B.left(1)], win = B.win === 0, out = {win, lost: L.map(l => l.lost), back: [], xp: 0, gear: [], cargo: 0};
        h.mana = Math.max(0, Math.round(B.sides[0].coffee)); h.wash = 0;
        if (g) { g.mana = Math.max(0, Math.round(B.sides[1].coffee)); g.wash = 0; }
        const nerve = side => L[side].lost.reduce((n, l) => n + l.n * U[l.u].val, 0);
        const spoils = (w, l) => {
            // the loser's gear and freight change hands
            R.wearing(l).concat(l.bag).forEach(x => { R.give(S, w, x); out.gear.push(x); });
            l.gear = {}; l.bag = [];
            l.cargo.slice().forEach(c => { if (!c.pax && R.canLoad(S, w, c).ok) { w.cargo.push(c); out.cargo++; } });
        };
        const pct = (w, q) => Math.min(0.85, 0.22 + R.eff(S, w).recover + (q ? 0.1 : 0));
        if (win) {
            h.army = L[0].army; h.beat++;
            out.back = R.comeBack(S, h.army, L[0].lost, pct(h, R.cities(S, h.owner).some(q => q.built.shop2)));
            out.xp = R.gain(S, h, 40 + nerve(1) * 3.1 + (g ? 160 + g.lvl * 50 : 0));
            if (g) { spoils(h, g); if (g.owner >= 0) { S.players[g.owner].rel[h.owner] = (S.players[g.owner].rel[h.owner] || 0) - 15; if (g.owner === 0) R.tell(S, 0, D.DRIVERS[g.id].name + ' lost a showdown with ' + S.players[h.owner].name + ' and has gone home for a lie-down.', {icon: 'bad', t: m.t, big: true}); } out.home = g.id; R.sendHome(S, g); } else if (m.obj) { const o = S.objs[m.obj]; if (o.k === 'mob') delete S.objs[m.obj]; else o.guard = null; } else if (m.place) { S.places[m.place].army = [null, null, null, null, null]; S.places[m.place].crewBeat = S.week; }
        } else {
            const w = g || null;
            if (w) { w.army = L[1].army; w.beat++; out.back = R.comeBack(S, w.army, L[1].lost, pct(w, false)); out.xp = R.gain(S, w, 40 + nerve(0) * 3.1 + 160 + h.lvl * 50); spoils(w, h); } else if (m.obj) { const o = S.objs[m.obj], q = o.k === 'mob' ? o : o.guard; q.n = Math.max(1, L[1].army.reduce((n, a) => n + (a ? a.n : 0), 0) + Math.floor(L[1].lost.reduce((n, a) => n + a.n, 0) * 0.3)); } else if (m.place) { const q = S.places[m.place]; q.army = L[1].army.map((a, i) => m.crew.includes(i) ? null : a); R.comeBack(S, q.army, L[1].lost.filter(l => !m.crew.includes(l.slot)), 0.3); if (m.crew.length) q.crewBeat = S.week; }
            if (h.owner === 0) R.tell(S, 0, D.DRIVERS[h.id].name + ' has gone home for a lie-down.', {icon: 'bad', t: m.t});
            out.home = h.id;
            R.sendHome(S, h);
        }
        R.dirty(S);
        const alive = win ? h : g;
        if (alive) R.trimLoad(S, alive);
        return out;
    };
    /* Pay them to forget about it: keep the trucks, lose the week. */
    R.settleUpPrice = (S, h) => Math.round((R.rawPower(h.army) * 11 + 150) / 50) * 50;
    R.settleUp = function (S, h, to) {
        const c = R.settleUpPrice(S, h), P = S.players[h.owner], home = R.cities(S, h.owner).sort((a, b) => W.near(W.byId[a.id].t, h.t) - W.near(W.byId[b.id].t, h.t))[0];
        if (P.res.cash < c || !home) return false;
        P.res.cash -= c;
        if (to >= 0) S.players[to].res.cash += c;
        h.t = W.byId[home.id].t; h.mp = 0; h.route = null;
        R.dirty(S);
        return true;
    };
    /* People on the road sometimes come along. ask: what they want for it, or null if they won't. */
    R.wouldJoin = function (S, h, u, n) {
        const e = R.eff(S, h), ratio = R.heroPower(S, h) / Math.max(1, n * U[u].val), keen = (ratio > 2.2 ? 0.16 : 0) + (ratio > 4 ? 0.14 : 0) + e.charm * 0.012 + e.network * 0.9 + e.join - (u === 'magpie' || u === 'haul' ? 0.35 : 0) + ({kombi: 0.1, icecream: 0.12, nomad: 0.05, bike: -0.1}[u] || 0);
        return {keen, ratio, ask: Math.round(n * U[u].cost.cash * 0.55 / 10) * 10};
    };
    R.runsAway = (S, h, u, n) => R.heroPower(S, h) > n * U[u].val * 5.5;

    /* ---------------------------------------------------------------- tricks out on the map */
    R.mapTrick = function (S, h, id) {
        const t = D.TRICKS[id], e = R.eff(S, h);
        if (!t || !t.map || !h.tricks.includes(id) || h.mana < t.cost) return null;
        if (t.kind === 'km') { if (h.ran === S.week) return null; h.ran = S.week; h.mp += 600; } else if (t.kind === 'reveal') { h.mana -= t.cost; return {seen: R.reveal(S, h.owner, h.t, 13 + e.charm * 0.5)}; } else if (t.kind === 'home') { const l = R.cities(S, h.owner); if (!l.length) return null; const q = l.sort((a, b) => W.near(W.byId[a.id].t, h.t) - W.near(W.byId[b.id].t, h.t))[0]; h.t = W.byId[q.id].t; h.mp = 0; h.route = null; R.deliver(S, h, q); R.rest(S, h, q); }
        h.mana -= t.cost;
        R.dirty(S);
        return {seen: []};
    };

    /* ---------------------------------------------------------------- how it ends */
    R.score = function (S, p) {
        const P = S.players[p], sh = R.share(S, p), win = S.done && S.done.win && p === 0;
        const n = sh * 2.2 + Math.min(120, (P.earned || 0) / 1500) + Math.min(80, P.drivers.reduce((a, id) => a + S.heroes[id].lvl, 0) * 1.3) + S.players.filter(o => o.i !== p && !o.alive).length * 28 + (P.clues || 0) * 4 + (S.flags.big ? 40 : 0) + (win ? 180 + Math.max(0, 150 - S.week) : 0);
        return Math.round(n * [0.7, 0.9, 1.1, 1.35, 1.65][S.level]);
    };
    R.title = n => D.TITLES.slice().reverse().find(t => n >= t[0])[1];
    R.checkWin = function (S) {
        if (S.done) return S.done;
        const Q = D.SCENARIOS[S.scen], me = S.players[0], end = (win, why, who) => { S.done = {win, why, who: who === undefined ? 0 : who, week: S.week}; return S.done; };
        if (!me.alive) return end(false, 'Your company has closed its doors.');
        if (!R.cities(S, 0).length) { me.homeless = (me.homeless || 0) + 1; if (me.homeless >= 4) return end(false, 'Four weeks without a depot. The bank would like the trucks back.'); } else me.homeless = 0;
        if (!S.players.some(o => o.i && o.alive)) return end(true, 'There is nobody left to compete with. It’s very quiet on the UHF.');
        if (Q.need && Q.need.every(id => S.places[id].owner === 0)) return end(true, 'You made it. ' + Q.need.map(id => R.info(id).name).join(', ').replace(/, ([^,]*)$/, ' and $1') + (Q.need.length > 1 ? ' are yours.' : ' is yours.'));
        if (S.goal <= 100) for (const P of S.players) { if (!P.alive) continue; P.hold = R.share(S, P.i) >= S.goal ? P.hold + 1 : 0; if (P.hold >= S.holdFor) return P.i ? end(false, P.name + ' has held ' + S.goal + '% of the market for ' + S.holdFor + ' weeks. That’s that.', P.i) : end(true, 'You’ve held ' + S.goal + '% of the market for ' + S.holdFor + ' weeks. The country runs on your trucks.'); }
        if (Q.hero === 'col' && me.drivers.indexOf('col') < 0 && !me.bench.some(b => b.id === 'col') && S.week > 1) return end(false, 'Col has gone home for good.');
        if (S.last && S.week > S.last) { if (Q.most) { const top = S.players.filter(o => o.alive).sort((a, b) => R.share(S, b.i) - R.share(S, a.i))[0]; return top.i ? end(false, 'The books are closed. ' + top.name + ' has the biggest share, with ' + Math.round(R.share(S, top.i)) + '%.', top.i) : end(true, 'The books are closed, and yours is the biggest number in them.'); } return end(false, 'Out of time. ' + (Q.need ? 'Sydney will have to wait for somebody else.' : 'The books are closed.')); }
        return null;
    };
})(typeof globalThis !== 'undefined' ? globalThis : window);
