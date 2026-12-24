/* The other companies. They play by the same rules as you do, with a bit more or less money depending on the level.
 * A turn is a generator, so the screen can act out what you can see and settle any showdown that involves you. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const D = FL.D, W = FL.W, R = FL.R, U = D.UNITS;
    const AI = FL.AI = {};
    const ways = P => P.id === 'you' ? {fight: 1.1, trade: 1, war: 0.8, buy: 0.8} : D.RIVALS[P.id].ai;

    /* ---------------------------------------------------------------- picking up skills */
    AI.levels = function (S, h) {
        while (h.pend.length) { const q = h.pend.shift(), likes = D.CLASSES[h.cls].likes, sp = D.DRIVERS[h.id].spec.skill, v = id => (likes[id] || 1) + R.skill(h, id) * 3 + (id === sp ? 6 : 0) + ({linehaul: 3, bullbar: 2, lean: 2, mechanic: 1}[id] || 0), o = q.opts.filter(id => R.skill(h, id) < 3 && (R.skill(h, id) || h.skills.length < D.SKILL_MAX)).sort((a, b) => v(b) - v(a))[0]; if (o) R.learn(S, h, o); }
    };

    /* ---------------------------------------------------------------- sizing things up */
    const foesAt = AI.foesAt = (S, q) => { const g = R.guardGrit(S, q), t = W.byId[q.id].t, all = q.army.concat(R.crew(S, q)); let n = all.some(Boolean) ? R.power(S, all, null, g) + R.dogs(q).dogs * 24 : 0; if (q.owner >= 0) R.herosAt(S, t).forEach(h => { if (h.owner === q.owner) n += R.heroPower(S, h) * (1 + g * 0.02); }); return n; };
    AI.scan = function (S, p) {
        const P = S.players[p], foes = [];
        S.players.forEach(o => { if (o.i !== p && o.alive && !R.truced(S, p, o.i)) R.heroes(S, o.i).forEach(h => foes.push({h, pow: R.heroPower(S, h), max: R.maxMp(S, h)})); });
        const cities = R.cities(S, p).map(q => {
            const t = W.byId[q.id].t, own = foesAt(S, q), near = foes.filter(f => W.near(f.h.t, t) * 112 < f.max * 1.15 && f.pow > own * 0.85);
            return {q, t, own, near, stock: Object.keys(q.stock).reduce((n, u) => n + (q.stock[u] || 0) * U[u].cost.cash, 0) + R.rawPower(q.army) * 20};
        });
        return {foes, cities, P};
    };

    /* ---------------------------------------------------------------- spending money */
    const PLAN = ['sales1', 'lot3', 'crib', 'ware1', 'gate1', 'shop1', 'lot2', 'sales2', 'lot5', 'cool', 'cargo', 'gate2', 'lot6', 'train1', 'ware2', 'special', 'shop2', 'sales3', 'bowser', 'gate3', 'lot7', 'train2', 'train3'];
    const PLAN2 = ['sales1', 'gate1', 'ware1', 'lot3', 'sales2', 'crib', 'special', 'shop1', 'cool', 'lot2', 'gate2', 'lot5', 'ware2', 'shop2', 'lot6', 'bowser', 'gate3', 'train1', 'lot7'];
    AI.build = function (S, p) {
        const P = S.players[p];
        let keep = 0;
        R.cities(S, p).sort((a, b) => (b.id === P.hq) - (a.id === P.hq) || D.CITIES[b.id].size - D.CITIES[a.id].size).forEach(q => {
            if (q.builtWk === S.week) return;
            let skipped = 0;
            for (const b of q.id === P.hq ? PLAN : PLAN2) {
                if (q.built[b]) continue;
                const c = R.canBuild(S, q, b);
                if (c.ok) { if (P.res.cash - (D.BUILDINGS[b].cost.cash || 0) < Math.max(keep, P.fund || 0)) return; R.build(S, q, b); return; }
                if (c.cost) { if (skipped++ === 0 && q.id === P.hq) { keep = Math.max(keep, Math.min(D.BUILDINGS[b].cost.cash, P.res.cash) * 0.6); if (D.BUILDINGS[b].cost.cash > P.res.cash * 2.2) continue; return; } if (skipped > 4) return; }
            }
        });
        return keep;
    };
    /* Fill a row of trucks, best value first. */
    AI.shop = function (S, q, army, budget) {
        const P = S.players[q.owner];
        ['train', 'bdub', 'semi', 'reefer', 'rigid', 'van', 'ute'].forEach(u => {
            if (!(q.stock[u] >= 1) || !R.fits(army, u)) return;
            const c = R.unitCost(S, q, u).cash, n = Math.min(R.most(S, q, u), Math.floor(budget / c));
            if (n > 0) { const k = R.buy(S, q, u, n, army); budget -= k * c; }
        });
        if (q.built.shop1 || q.built.shop2) army.forEach((a, i) => { if (a && R.canFit(q, a.u) && R.can(P, R.fitCost(a.u, a.n)) && R.fitCost(a.u, a.n).cash < P.res.cash * 0.3) R.fit(S, q, army, i); });
        return budget;
    };
    AI.manage = function (S, p, late) {
        const P = S.players[p], scan = AI.scan(S, p);
        // half of what comes in is for trucks, whatever the builders say
        if (!late) P.fund = Math.min(P.res.cash, Math.max(0, (P.fund || 0) + Math.max(0, P.last ? P.last.cash : 900) * 0.5));
        const keep = AI.build(S, p);
        // more depots, more drivers
        const want = Math.min(R.maxDrivers(S, p), 1 + Math.ceil(scan.cities.length * 0.8) + (S.week > 12 ? 1 : 0));
        if (P.drivers.length < want) for (const c of scan.cities) { if (!c.q.built.crib) continue; const l = P.bench.filter(b => S.week - b.w >= 2).map(b => b.id).concat(P.hires).filter(id => R.canHire(S, p, id, c.q).ok); if (l.length && P.res.cash - R.hireCost(S, l[0], c.q).cash > 500) { const h = R.hire(S, p, l[0], c.q); if (h) AI.levels(S, h); break; } }
        const heroes = R.heroes(S, p).sort((a, b) => R.heroPower(S, b) - R.heroPower(S, a)), chief = heroes[0];
        // somebody is coming: put trucks on the gate
        scan.cities.forEach(c => { if (c.near.length && P.res.cash > 500) AI.shop(S, c.q, c.q.army, (P.res.cash - 200) * 0.6); });
        heroes.forEach(h => {
            const q = R.placeAt(S, h.t);
            if (!q || q.owner !== p || !q.city) return;
            const c = scan.cities.find(x => x.q === q), safe = !c || !c.near.length;
            // the best driver takes the best trucks
            if ((h === chief || heroes.length < 3) && safe) q.army.forEach((a, i) => { if (a && R.fits(h.army, a.u)) { R.addTo(h.army, a.u, a.n); q.army[i] = null; } });
            const room = Math.max(P.fund || 0, P.res.cash - keep) - 200, had = P.res.cash;
            if (room > 200) AI.shop(S, q, h.army, room * (h === chief ? 1 : 0.5));
            P.fund = Math.max(0, (P.fund || 0) - (had - P.res.cash));
            swapWeak(S, h, q);
        });
        R.dirty(S);
        return scan;
    };
    /* Leave the utes at home once there is something better to drive. */
    const swapWeak = function (S, h, q) { if (h.army.every(Boolean)) { const w = h.army.map((a, i) => [a.n * U[a.u].val, i]).sort((a, b) => a[0] - b[0])[0], better = ['train', 'bdub', 'semi', 'reefer', 'rigid'].find(u => q.stock[u] >= 1 && !h.army.some(a => a.u === u) && R.most(S, q, u) * U[u].val > w[0] * 1.3); if (better && R.fits(q.army, h.army[w[1]].u)) { R.addTo(q.army, h.army[w[1]].u, h.army[w[1]].n); h.army[w[1]] = null; R.buy(S, q, better, R.most(S, q, better), h.army); } } };

    /* How keen they are on you in particular, by level. */
    const PICK = [0.45, 0.75, 1, 1.12, 1.25], keen = (S, o) => o >= 0 && S.players[o].human ? PICK[S.level] : 1;

    /* ---------------------------------------------------------------- where to go */
    const objWorth = function (S, h, o) {
        const seen = h.seen[o.id];
        switch (o.k) {
            case 'load': return {cash: o.n, parts: o.n * 90, fuel: o.n * 60, favour: 600}[o.res];
            case 'chest': return 1000;
            case 'gear': return 500 + 600 * D.GEAR[o.gear].rank;
            case 'stray': return U[o.unit].cost.cash * o.n * 0.8;
            case 'big': return seen ? 0 : 800;
            case 'roadhouse': return seen === S.week ? 0 : 170;
            case 'wash': return h.wash ? 0 : 110;
            case 'oldhand': return seen ? 0 : R.skill(h, o.skill) ? 150 : h.skills.length < D.SKILL_MAX ? 650 : 0;
            case 'college': return seen || S.players[h.owner].res.cash < 4000 ? 0 : 500;
            case 'garage': return seen ? 0 : 900;
            case 'toll': return o.owner === h.owner ? 0 : 900;
            case 'ruin': return o.done ? 0 : 2400 * o.rank;
            case 'pit': return o.done ? 0 : 11000 * o.rank;
            case 'hitch': return 500;
            case 'board': return h.tricks.includes(o.trick) || D.TRICKS[o.trick].lvl > 1 && R.skill(h, 'yarns') < 2 ? 0 : 220;
            case 'park': return ['tow', 'header', 'icecream'].includes(o.unit) && R.fits(h.army, o.unit) && o.stock ? 250 : 0;
            case 'mob': return 90;
        }
        return 0;
    };
    AI.choose = function (S, h, scan, skip) {
        const P = scan.P, w = ways(P), me = R.heroPower(S, h), max = R.maxMp(S, h), f = R.flood(S, h, {limit: max * 3.4 + h.mp}), nerve = 1.32 / w.fight, chief = R.heroes(S, h.owner).every(x => x === h || R.heroPower(S, x) <= me);
        const cap = R.capacity(S, h), on = R.loadedOn(h);
        let best = null;
        const offer = (t, v, k, x) => {
            if (v <= 0 || skip.has(t)) return;
            const c = f.cost[t];
            if (c === Infinity) return;
            const wk = c <= h.mp ? c / max * 0.55 : 0.75 + (c - h.mp) / max;
            // don't wander past someone who could eat you
            if (scan.foes.some(q => q.pow > me * 1.35 && W.near(q.h.t, t) < 7)) v *= k === 'defend' ? 1 : 0.35;
            let s = v / (0.3 + wk);
            if (h.ai && h.ai.t === t) s *= 1.3;
            if (!best || s > best.s) best = {t, v, s, k, f, x};
        };
        Object.values(S.places).forEach(q => {
            const t = W.byId[q.id].t;
            if (t === h.t) return;
            const cargo = h.cargo.reduce((n, c) => n + (c.to === q.id ? c.pax ? 700 : R.payFor(S, h, c) * 1.25 : 0), 0) * w.trade;
            if (q.owner === h.owner) {
                let v = cargo;
                if (q.city) {
                    const c = scan.cities.find(x => x.q === q);
                    if (c) {
                        const def = c.near.length ? Math.max(...c.near.map(n => n.pow)) : 0;
                        if (def && me > def * 0.75 && f.cost[t] <= max * 1.1) offer(t, R.worthOf(S, q) * 1.6, 'defend');
                        v += Math.min(c.stock, Math.max(0, Math.max(P.fund || 0, P.res.cash * 0.5) - 200)) * (chief ? 0.7 : 0.25);
                        if (cap.all - on.all > 2 && q.freight.length) { const b = R.bestLoad(S, h, q); if (b) v += b.pay * 0.55 * w.trade * (chief ? 0.8 : 1.2); }
                        if (D.TRICKS && q.built.train1 && h.tricks.length < 2) v += 260;
                    }
                }
                offer(t, v, 'home');
                return;
            }
            if (q.owner >= 0 && R.truced(S, h.owner, q.owner)) { offer(t, cargo, 'drop'); return; }
            const def = foesAt(S, q);
            if (def * nerve < me) {
                const v = R.worthOf(S, q) * (q.city ? 1.15 : 0.95) + R.weight(q.id) * 260 + (q.owner >= 0 ? 700 * w.fight : 0) + (q.owner >= 0 && S.players[q.owner].hq === q.id ? 1500 : 0) - def * 12 * Math.min(1, def / Math.max(1, me));
                offer(t, v * keen(S, q.owner) + cargo, 'take');
            } else if (q.owner < 0 && R.quote(S, h.owner, q, h) < P.res.cash * 0.62 * w.buy) offer(t, R.worthOf(S, q) * 0.8 + cargo, 'buy');
            else offer(t, cargo, 'drop');
        });
        Object.values(S.objs).forEach(o => {
            let v = objWorth(S, h, o);
            if (!v) return;
            const g = o.k === 'mob' ? o : o.done ? null : o.guard;
            if (g) { const p = g.n * U[g.u].val; if (p * nerve * 1.08 > me) return; v += p * 5 - p * 13 * Math.min(1, p / Math.max(1, me)); }
            offer(o.t, v, 'obj', o);
        });
        scan.foes.forEach(q => { if (q.h.owner < 0) return; const pl = R.placeAt(S, q.h.t); if (pl && pl.owner === q.h.owner) return; if (me > q.pow * nerve * 1.05) offer(q.h.t, (700 + q.pow * 11 * w.fight + q.h.cargo.reduce((n, c) => n + c.pay * 0.5, 0)) * keen(S, q.h.owner), 'hunt', q.h); });
        return best;
    };

    /* ---------------------------------------------------------------- getting it done */
    /* Fight whoever is in the way. Ends with 'go' if the road is clear, or 'no'. */
    function* fight(S, h, foe) {
        const B = R.showdown(S, h, foe);
        yield {k: 'battle', h, foe, B};
        if (B.away) return 'no';
        if (!B.over) B.runOut();
        const res = R.settle(S, B);
        AI.tidy(S);
        yield {k: 'settled', h, foe, B, res};
        return res.win ? 'go' : 'no';
    }
    AI.tidy = S => S.players.forEach(P => { if (!P.human || P.bot) P.drivers.forEach(id => AI.levels(S, S.heroes[id])); });
    function* meet(S, h, c, goal) {
        const P = S.players[h.owner], me = R.heroPower(S, h), nerve = 1.32 / ways(P).fight;
        if (c.k === 'mate') return 'no';
        if (c.k === 'hero') { if (R.truced(S, h.owner, c.hero.owner) || R.heroPower(S, c.hero) * nerve > me) return 'no'; return yield* fight(S, h, {hero: c.hero}); }
        if (c.k === 'mob' || c.k === 'guard') {
            const g = c.k === 'mob' ? c.obj : c.obj.guard, j = R.wouldJoin(S, h, g.u, g.n);
            if (R.fits(h.army, g.u) && ['tow', 'header', 'semi', 'icecream', 'works'].includes(g.u) && R.rnd(S) < j.keen && j.ask < P.res.cash * 0.4) { P.res.cash -= j.ask; R.addTo(h.army, g.u, g.n); if (c.k === 'mob') delete S.objs[c.obj.id]; else c.obj.guard = null; R.dirty(S); return 'go'; }
            if (g.n * U[g.u].val * nerve > me) return 'no';
            return yield* fight(S, h, {obj: c.obj});
        }
        const q = c.place, paid = R.deliver(S, h, q);
        if (paid.length) { AI.levels(S, h); yield {k: 'drop', h, place: q, paid}; }
        if (goal.k === 'drop' || q.owner >= 0 && R.truced(S, h.owner, q.owner)) return 'no';
        if (goal.k === 'buy' || q.owner < 0 && foesAt(S, q) * nerve > me) { if (R.buyout(S, h.owner, q, h)) { yield {k: 'took', h, place: q, how: 'buy'}; return 'go'; } return 'no'; }
        for (let i = 0; i < 12; i++) {
            const d = R.defender(S, q);
            if (!d) break;
            if (d.empty) { R.sendHome(S, d.hero); continue; }
            const pow = d.hero ? R.heroPower(S, d.hero) : R.power(S, q.army.concat(R.crew(S, q)), null, R.guardGrit(S, q));
            if (pow * nerve * 0.95 > R.heroPower(S, h)) return 'no';
            if ((yield* fight(S, h, d)) !== 'go') return 'no';
        }
        R.capture(S, q, h.owner, 'fight', h);
        yield {k: 'took', h, place: q, how: 'fight'};
        return 'go';
    }
    /* Pull in: sell, shop, load up. */
    AI.dock = function (S, h, q, scan) {
        AI.levels(S, h);
        R.rest(S, h, q);
        const P = scan.P;
        const c = scan.cities.find(x => x.q === q);
        if (c && !c.near.length) { const chief = R.heroes(S, h.owner).every(x => x === h || R.heroPower(S, x) <= R.heroPower(S, h) * 1.05); if (chief) q.army.forEach((a, i) => { if (a && R.fits(h.army, a.u)) { R.addTo(h.army, a.u, a.n); q.army[i] = null; } }); const had = P.res.cash; if (had > 500) AI.shop(S, q, h.army, Math.max(P.fund || 0, (had - 300) * 0.4) * (chief ? 1 : 0.5)); P.fund = Math.max(0, (P.fund || 0) - (had - P.res.cash)); R.dirty(S); }
        for (let i = 0; i < 3; i++) { const b = R.bestLoad(S, h, q); if (!b || b.v < 90) break; b.take.forEach(x => R.loadUp(S, h, q, x)); }
    };
    function* drive(S, h, scan) {
        const skip = new Set();
        const q0 = R.placeAt(S, h.t);
        if (q0 && q0.owner === h.owner && q0.city) AI.dock(S, h, q0, scan);
        for (let k = 0; k < 16; k++) {
            if (S.heroes[h.id].owner !== scan.P.i || h.mp < 100 || S.done) return;
            const goal = AI.choose(S, h, scan, skip);
            if (!goal || goal.s < 40) return;
            h.ai = {t: goal.t, k: goal.k};
            const route = FL.trace(goal.f, goal.t);
            if (!route || !route.length) { skip.add(goal.t); continue; }
            let stopped = false;
            for (const t of route) {
                const c = R.contact(S, h, t, t !== goal.t);
                if (c) { const r = yield* meet(S, h, c, goal); if (h.owner !== scan.P.i) return; if (r !== 'go') { skip.add(t); skip.add(goal.t); stopped = true; break; } }
                const from = h.t, s = R.step(S, h, t);
                if (!s) return;
                AI.levels(S, h);
                yield {k: 'step', h, from, t, s};
                const q = R.placeAt(S, t);
                if (q && q.owner === h.owner && t !== goal.t && q.city && h.cargo.length < 2) R.rest(S, h, q);
            }
            if (stopped) continue;
            if (h.t === goal.t) {
                h.ai = null;
                const o = R.objAt(S, h.t), q = R.placeAt(S, h.t);
                if (o && FL.VISIT[o.k]) { const V = FL.VISIT[o.k]; R.visit(S, h, o, V.ai ? V.ai(S, h, o) : 0); AI.levels(S, h); yield {k: 'visit', h, o}; }
                if (q && q.owner === h.owner && q.city) AI.dock(S, h, q, scan);
                skip.add(goal.t);
            }
        }
    }

    /* ---------------------------------------------------------------- the office */
    AI.politics = function (S, p) {
        const P = S.players[p], w = ways(P), lead = S.players.filter(o => o.alive).sort((a, b) => R.share(S, b.i) - R.share(S, a.i))[0];
        R.owned(S, p).forEach(q => { const d = R.drift(S, q); if (!d.held && d.n < 0 && q.loyal < 45 && R.can(P, R.exclCost(S, q)) && (q.city || P.res.favour > 4)) R.exclusive(S, q); q.price = d.n < -3 && q.loyal < 60 ? 0 : q.loyal > 92 ? 2 : q.loyal < 70 ? 1 : q.price; });
        if (P.res.cash < 700) P.wars = {};
        if (S.week < 9) return;
        if (P.res.cash > 2600 && R.rnd(S) < 0.16 * w.war) {
            const l = Object.values(S.places).filter(q => q.owner >= 0 && q.owner !== p && R.canWar(S, p, q.id).ok).map(q => [q, (100 - q.loyal) * 0.6 + R.weight(q.id) * 7 + (lead && q.owner === lead.i ? 25 : 0) + (S.players[q.owner].rel[p] || 0) * -0.1 + R.rnd(S) * 30]).sort((a, b) => b[1] - a[1]);
            if (l.length) R.war(S, p, l[0][0].id);
        }
        if (P.res.cash > 7000 && P.res.favour > 0 && R.rnd(S) < 0.14 * w.buy) {
            const l = R.owned(S, p).length ? Object.values(S.places).filter(q => q.owner >= 0 && q.owner !== p && R.canBuyout(S, p, q).ok && R.quote(S, p, q) < P.res.cash * 0.6 && R.reachOf(S, p, q.id).d < 3200) : [];
            if (l.length) { const q = R.pick(S, l); if (S.players[q.owner].human && !S.players[q.owner].bot) S.pending.push({k: 'offer', d: {by: p, place: q.id, price: Math.round(R.quote(S, p, q) * 0.92 / 50) * 50}}); else R.buyout(S, p, q); }
        }
        // a quiet word
        if (R.rnd(S) < 0.08) { const l = S.players.filter(o => o.alive && o.i !== p && !R.truced(S, p, o.i) && R.strength(S, o.i) > R.strength(S, p) * 1.25); if (l.length && P.res.favour > 0) { const o = R.pick(S, l); if (o.human && !o.bot) { if (!S.pending.some(e => e.k === 'peace')) S.pending.push({k: 'peace', d: {by: p, c: Math.round(Math.min(P.res.cash * 0.25, 1500) / 50) * 50}}); } else if (R.likesTruce(S, p, o.i) && lead && o.i !== lead.i) R.truce(S, p, o.i); } }
    };
    Object.assign(FL.EVENTS, {
        offer: {w: () => 0, ask: true, text: (S, d) => { const P = S.players[d.by]; return {title: P.name + ' would like to buy ' + R.info(d.place).name, text: R.money(d.price) + ', this week only.', boss: P.id, t: W.byId[d.place].t, opts: [{label: 'Sell', note: '+' + R.money(d.price) + ', and they get the town', off: S.places[d.place].owner !== 0 || P.res.cash < d.price}, {label: 'No deal', note: 'They’ll get over it'}]}; }, go(S, d, i) { const P = S.players[d.by]; if (i) return D.RIVALS[P.id].lose[0]; P.res.cash -= d.price; S.players[0].res.cash += d.price; const q = S.places[d.place]; q.army = [null, null, null, null, null]; R.capture(S, q, d.by, 'buy'); return 'Sold. The keys were still warm.'; }},
        peace: {w: () => 0, ask: true, text: (S, d) => { const P = S.players[d.by]; return {title: P.name + ' would like a truce', text: 'Eight weeks. No showdowns, no undercutting.' + (d.c ? ' They’ll throw in ' + R.money(d.c) + '.' : ''), boss: P.id, opts: [{label: 'Agree', note: d.c ? '+' + R.money(d.c) : 'Eight quiet weeks'}, {label: 'Decline', note: 'It was a good offer'}]}; }, go(S, d, i) { const P = S.players[d.by]; if (i) { P.rel[0] = (P.rel[0] || 0) - 8; return 'They’ve taken it well. They have not taken it well.'; } P.res.cash -= d.c; S.players[0].res.cash += d.c; R.truce(S, 0, d.by); return R.pick(S, D.RIVALS[P.id].truce); }}
    });

    AI.turn = function* (S, p) {
        const P = S.players[p];
        if (!P.alive) return;
        AI.tidy(S);
        let scan = AI.manage(S, p, false);
        const order = R.heroes(S, p).sort((a, b) => R.heroPower(S, b) - R.heroPower(S, a)).map(h => h.id);
        for (const id of order) { const h = S.heroes[id]; if (h.owner !== p) continue; yield* drive(S, h, scan); if (S.done) return; scan = AI.scan(S, p); }
        AI.manage(S, p, true);
        AI.politics(S, p);
    };
    /* Same again with nobody watching. */
    AI.play = function (S, p) { for (const e of AI.turn(S, p)) if (e.k === 'battle' && !e.B.over) e.B.runOut(); };
})(typeof globalThis !== 'undefined' ? globalThis : window);
