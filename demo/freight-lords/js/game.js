/* Playing a week: picking a driver, planning a trip, driving it, dealing with whoever is in the way, and letting everyone else have a go. */
(function () {
    'use strict';
    const FL = window.FL, D = FL.D, W = FL.W, R = FL.R, UI = FL.UI, Art = FL.Art, U = D.UNITS, h = UI.h, X = FL.X, G = FL.G, Mp = FL.Map, Ga = FL.Game = {};
    const snd = id => FL.Snd.play(id), $ = UI.$, first = id => X.first(id), me = () => G.S.players[0], hero = () => G.sel && G.S.heroes[G.sel] && G.S.heroes[G.sel].owner === 0 ? G.S.heroes[G.sel] : null;
    let busy = 0, leaving = false, plan = null, flood = null, floodKey = '', box = {}, stop = false;
    Ga.busy = () => busy > 0;
    const work = async f => { busy++; document.body.classList.toggle('busy', true); try { return await f(); } finally { busy--; if (!busy) document.body.classList.remove('busy'); Ga.refresh(); if (!busy && leaving) { leaving = false; setTimeout(Ga.go, 0); } } };

    /* ================================================================ around the edge of the map */
    Ga.build = function () {
        const side = $('side'), cmd = (icon, label, key, go) => h('button.btn', {'aria-label': label, tip: '<b>' + label + '</b>' + (key ? ' (' + key + ')' : ''), onclick: () => { snd('click'); go(); }}, UI.icon(icon, {w: 30, h: 28, k: UI.smallK() + 0}));
        side.textContent = '';
        box = {mini: h('canvas#mini', {'aria-label': 'Small map'}), heroes: h('div#heroes.box'), depots: h('div#depots.box.scroll'), info: h('div#info.box'), end: h('button#endweek.btn.main', {onclick: () => Ga.endWeek(), tip: 'Everyone else has a go, then it’s Monday. (E)'}, 'End the week')};
        box.cmds = h('div#cmds', cmd('driver', 'Driver', 'H', () => hero() && !busy && X.driver(G.sel)), cmd('truck', 'Go', 'Enter', () => Ga.go()), cmd('map', 'Atlas', 'M', () => X.atlas()), cmd('pallet', 'Freight board', 'F', () => X.freight()), cmd('book', 'The books', 'B', () => X.books()),
            cmd('app', 'Tricks', 'T', () => hero() && !busy && X.tricks(hero())), cmd('clock', 'Next driver', 'N', () => Ga.next()), cmd('depot', 'Next depot', 'D', () => Ga.nextDepot()), cmd('flag', 'The competition', 'R', () => X.rivals()), cmd('cog', 'Menu', 'Esc', () => Ga.menu()));
        side.append(h('div.box.minibox', {style: 'padding:3px'}, box.mini), box.heroes, box.depots, box.cmds, box.info, box.end);
        Mp.mini(box.mini);
    };
    const chip = function (q) {
        const S = G.S, e = R.eff(S, q), mp = R.maxMp(S, q, e), asleep = q.rest === S.week;
        return h('button.chip.hero', {cls: G.sel === q.id ? 'sel' : '', 'aria-label': D.DRIVERS[q.id].name, tip: () => '<b>' + D.DRIVERS[q.id].name + '</b>, level ' + q.lvl + '<br>' + Math.round(q.mp / 100) + ' of ' + Math.round(mp / 100) + ' tiles left, ' + R.loadedOn(q).all + ' of ' + R.capacity(S, q, e).all + ' pallets<br>' + X.where(S, q.t), ondblclick: () => { if (!busy) X.driver(q.id); }, onclick: () => { snd('click'); if (G.sel === q.id && !busy) { Mp.centre(q.t); return; } Ga.select(q.id, true); }}, UI.face(q.id, {k: Math.max(1, Math.round((devicePixelRatio || 1) * 0.95))}), q.route && q.route.length ? h('span.dot') : null, q.pend.length ? h('span.dot.red') : null, h('span.tag', q.lvl), asleep ? h('span.zz', 'parked') : null, h('div.bars', h('i', {style: 'width:' + Math.min(100, q.mp / mp * 100) + '%'}), h('i', {style: 'width:' + Math.min(100, q.mana / Math.max(1, e.max) * 100) + '%'})));
    };
    /* quiet: only the numbers changed, leave the map alone. */
    Ga.refresh = function (quiet) {
        const S = G.S;
        if (!S || !box.heroes) return;
        const P = me(), b = R.books(S, 0), res = (k, v, d, tip) => h('span.res', {cls: k === 'cash' && P.res.cash < 0 ? 'short' : '', tip}, UI.icon(k, {w: 24, h: 24, k: UI.smallK()}), h('b.num', v), d ? h('small', {cls: d < 0 ? 'bad' : ''}, UI.sign(d)) : null);
        $('bar').textContent = '';
        $('bar').append(res('cash', R.money(P.res.cash), b.cash, '<b>Cash</b><br>About ' + R.money(b.cash) + ' on Monday, plus whatever you deliver.'), res('fuel', Math.floor(P.res.fuel), Math.round(b.fuel), '<b>Fuel</b><br>Run out and you’ll buy it at the pump, for more. Diesel is ' + R.money(R.pump(S, 0)) + ' today.'), res('parts', Math.floor(P.res.parts), Math.round(b.parts), '<b>Parts</b><br>For building, and for bigger trucks.'), res('favour', Math.floor(P.res.favour), Math.round(b.favour * 2) / 2, '<b>Favours</b><br>People who owe you one. Government contracts pay in these.'),
            h('span.res', {tip: '<b>Your share of the market</b><br>' + UI.esc(D.SCENARIOS[S.scen].goal)}, UI.icon('trophy', {w: 24, h: 24, k: UI.smallK()}), h('b.num', Math.round(R.share(S, 0)) + '%'), P.hold ? h('small', 'held ' + P.hold + ' of ' + S.holdFor) : null), h('span.date', h('b', 'Week ' + S.week), S.last ? h('span.mute', ' of ' + S.last) : null, h('span.hidephone', ', month of ' + D.MONTHS[S.month].name)));
        box.heroes.textContent = '';
        const l = R.heroes(S, 0);
        box.heroes.append(...l.map(chip));
        for (let i = l.length; i < Math.min(4, R.maxDrivers(S, 0)); i++) box.heroes.append(h('div.chip.hero.empty.hidephone', {tip: 'Room for another driver. Hire one at a depot with a crib room.'}));
        box.depots.textContent = '';
        R.cities(S, 0).sort((a, c) => (c.id === P.hq) - (a.id === P.hq) || D.CITIES[c.id].size - D.CITIES[a.id].size).forEach(q => { const can = q.builtWk !== S.week && Object.keys(D.BUILDINGS).some(x => R.canBuild(S, q, x).ok), t = W.byId[q.id].t; box.depots.append(h('button.chip.depot', {'aria-label': R.nameOf(q), tip: '<b>' + R.nameOf(q) + '</b><br>' + R.money(R.cityIncome(S, q)) + ' a week, loyalty ' + Math.round(q.loyal) + (can ? '<br>Could build something this week.' : '') + (q.freight.length ? '<br>' + q.freight.length + ' loads waiting.' : ''), onclick: () => { if (busy) return; snd('click'); Mp.centre(t); FL.Depot.open(q.id); }}, Art.pic('city', {id: q.id, l: P.livery}, {w: 52, h: 38, k: UI.smallK()}), can ? h('span.dot') : null, q.strike >= S.week ? h('span.dot.red') : null)); });
        info();
        box.end.disabled = busy > 0;
        box.end.classList.toggle('idle', !busy && !l.some(q => q.mp >= 300 && q.rest !== S.week));
        flood = null;
        if (!quiet) { Mp.stale(); Mp.redraw(); }
        if (plan && !busy) showPlan();
    };
    const info = function () {
        const S = G.S, q = hero(), I = box.info;
        I.textContent = '';
        if (!q) { I.append(h('p', 'No driver picked. Your depots are still open.')); return; }
        const e = R.eff(S, q), on = R.loadedOn(q), cap = R.capacity(S, q, e);
        I.append(h('h3', D.DRIVERS[q.id].name), h('div.mute', D.CLASSES[q.cls].name + ', level ' + q.lvl + '. ' + X.where(S, q.t) + '.'), h('div', {style: 'margin:4px 0'}, UI.convoy(q.army, me().livery, true)), h('div', Math.round(q.mp / 100) + ' tiles left this week. ' + (on.all ? on.all + ' of ' + cap.all + ' pallets on.' : 'Room for ' + cap.all + ' pallets.')),
            ...q.cargo.slice(0, 3).map(c => h('div.mute', (c.pax ? 'A hitchhiker' : c.n + ' ' + D.GOODS[c.g].name) + ' to ', h('button.link', {onclick: () => { if (!busy) Ga.plan(q.id, W.byId[c.to].t); }}, R.info(c.to).name), c.pax ? '' : S.week > c.due ? ', late' : ', by week ' + c.due)));
    };
    Ga.note = function (t, cls) { const L = $('log'), was = L.lastElementChild; if (was && was.textContent === t) { was.remove(); } const e = h('div', {cls: cls || ''}, t); if (UI.stack.length || $('game').hidden) { toast(t, cls); } L.append(e); while (L.children.length > 5) L.firstChild.remove(); setTimeout(() => e.classList.add('out'), 6500); setTimeout(() => e.remove(), 7200); };
    let bread = null;
    const toast = (t, cls) => { if (bread) bread.remove(); bread = h('div', {style: 'position:absolute;left:50%;bottom:26px;transform:translateX(-50%);z-index:45;background:rgba(16,10,6,.94);border:1px solid var(--gold2);border-left:3px solid var(--gold);padding:7px 14px;max-width:min(92%,460px);pointer-events:none', cls: cls || ''}, t); document.body.append(bread); const b = bread; setTimeout(() => b.remove(), 2800); };
    const status = t => { const s = $('status'); s.textContent = ''; s.append(...[].concat(t).filter(Boolean)); };

    /* ================================================================ who, and where to */
    Ga.select = function (id, look) {
        G.sel = id; clearPlan();
        const q = hero();
        if (q) { q.rest = q.rest === G.S.week ? 0 : q.rest; if (look) Mp.centre(q.t); if (q.route && q.route.length) { plan = {id, t: q.route[q.route.length - 1], route: q.route.slice()}; } }
        Ga.refresh();
    };
    Ga.next = function () { if (busy) return; const S = G.S, l = R.heroes(S, 0).filter(q => q.mp >= 200 && q.rest !== S.week), i = l.findIndex(q => q.id === G.sel); if (!l.length) { Ga.note('Everyone’s driven as far as they can this week.'); return; } Ga.select(l[(i + 1) % l.length].id, true); };
    let dep = 0;
    Ga.nextDepot = function () { if (busy) return; const l = R.cities(G.S, 0); if (!l.length) return; const here = hero() && R.placeAt(G.S, hero().t); const q = here && here.owner === 0 && here.city ? here : l[dep++ % l.length]; Mp.centre(W.byId[q.id].t); FL.Depot.open(q.id); };
    const clearPlan = () => { plan = null; Mp.route(null); };
    const floods = q => { const k = q.id + '|' + q.t + '|' + G.S.week; if (!flood || floodKey !== k) { flood = R.flood(G.S, q, {known: true}); floodKey = k; } return flood; };
    const showPlan = () => { const q = G.S.heroes[plan.id]; if (!q || q.owner !== 0 || G.sel !== plan.id) { clearPlan(); return; } Mp.route({tiles: plan.route, weeks: R.weeks(G.S, q, plan.route)}); };
    Ga.plan = function (id, t) {
        if (G.sel !== id) Ga.select(id);
        const q = hero(), route = q && FL.trace(floods(q), t);
        if (!route || !route.length) { clearPlan(); return false; }
        plan = {id, t, route}; q.route = route.slice(); showPlan();
        const w = R.weeks(G.S, q, route), n = w[w.length - 1];
        status([h('b', X.where(G.S, t)), UI.tap(n ? 'About ' + UI.wks(n) + ' and a bit. Click again to set off.' : 'You’ll get there this week. Click again to go.')]);
        return true;
    };

    /* What a click on something means right now. */
    const describe = function (p) {
        const S = G.S, t = p.t;
        if (t < 0) return '';
        if (!S.fog[0][t]) { const pl = R.placeAt(S, t); return pl ? [h('b', R.nameOf(pl)), 'You’ve heard of it.'] : W.road[t] ? 'A road, according to the atlas.' : W.land[t] ? 'Nobody’s been there. The atlas is guessing.' : 'Probably sea.'; }
        const g = p.hero || R.heroAt(S, t), o = R.objAt(S, t), q = R.placeAt(S, t), out = [], u = hero();
        if (g) out.push(h('b', D.DRIVERS[g.id].name), g.owner ? S.players[g.owner].name + ', level ' + g.lvl + '.' : 'Level ' + g.lvl + '.', !u || !g.owner || g === u ? null : h('span.mute', UI.strength(R.heroPower(S, u), R.heroPower(S, g)) + '.'));
        else if (q) out.push(h('b', R.nameOf(q)), q.owner === 0 ? 'Yours.' : q.owner > 0 ? S.players[q.owner].name + '.' : 'Nobody’s, yet.', h('span.mute.hidephone', q.city ? '' : D.TOWNS[q.id].perk));
        else if (o) out.push(h('b', Ga.objName(o)), Ga.guardText(o));
        else out.push(h('b', S.closed[t] >= S.week ? 'Flooded road' : W.road[t] ? W.RNAME[W.road[t]] : W.TNAME[W.terr[t]]), S.closed[t] >= S.week ? 'Closed until week ' + (S.closed[t] + 1) + '.' : null);
        if (u && !g && t !== u.t) { const c = floods(u).cost[t]; if (c === Infinity) out.push(h('span.mute', 'No way through.')); else { const mp = R.maxMp(S, u); out.push(h('span.mute.end', c <= u.mp ? Math.ceil(c / 100) + ' tiles' : 'about ' + (Math.round((0.5 + (c - u.mp) / mp) * 2) / 2 || 1) + ' weeks')); } }
        return out;
    };
    Ga.objName = o => o.k === 'mob' ? R.count(o.n, o.u) : o.k === 'big' ? D.BIG.find(b => b.id === o.big).name : o.k === 'park' ? D.PARKS[o.unit] : o.k === 'load' ? {cash: 'A dropped cash box', parts: 'Loose parts', fuel: 'Jerry cans', favour: 'Somebody’s briefcase'}[o.res] : o.k === 'stray' ? R.exact(o.n, o.unit) + ', keys in' : o.k === 'gear' ? 'Something shiny' : D.OBJ[o.k].name;
    Ga.guardText = o => { const g = o.k === 'mob' ? o : o.done ? null : o.guard, u = hero(); if (!g) return o.owner !== undefined && o.k === 'toll' ? o.owner === 0 ? 'Yours.' : o.owner > 0 ? R.s(G.S.players[o.owner].name) + '.' : 'Nobody’s.' : null; return h('span.mute', (o.k === 'mob' ? '' : 'Guarded by ' + R.low(R.count(g.n, g.u)) + '. ') + (u ? UI.strength(R.heroPower(G.S, u), g.n * U[g.u].val) + '.' : '')); };

    Mp.on.hover = function (p) {
        if (!G.S) return;
        status(describe(p));
        const u = hero();
        if (busy || p.t < 0) { Mp.cursor(busy ? 'progress' : ''); return; }
        const own = p.hero && p.hero.owner === 0, home = p.place && p.place.owner === 0 && p.place.city && !p.on;
        Mp.cursor(own || home || u && p.t !== u.t && floods(u).cost[p.t] < Infinity ? 'pointer' : 'default');
    };
    Mp.on.click = function (p, touch) {
        const S = G.S;
        if (!S || busy || p.t < 0) return;
        if (touch) status(describe(p));
        const u = hero(), q = S.fog[0][p.t] ? R.placeAt(S, p.t) : null;
        if (p.hero && p.hero.owner === 0) {
            if (p.hero !== u) { if (u && plan && plan.t === p.hero.t) { Ga.go(); return; } if (u && W.near(u.t, p.hero.t) < 1.6 && !R.placeAt(S, u.t)) { if (!Ga.plan(u.id, p.hero.t)) Ga.select(p.hero.id); return; } snd('click'); Ga.select(p.hero.id); return; }
            snd('click'); if (q && q.owner === 0 && q.city) FL.Depot.open(q.id, u.id); else X.driver(u.id); return;
        }
        // the building opens the depot; its driveway is somewhere to drive to
        if (q && q.owner === 0 && q.city && (!u || u.t === p.t || p.place && !p.on && !(plan && plan.t === p.t))) { snd('click'); FL.Depot.open(q.id); return; }
        if (!u) { Ga.info(p); return; }
        if (p.t === u.t) { const o = R.objAt(S, p.t); if (o) work(() => visit(u, o)); else if (q && q.owner !== 0) work(() => arrive(u)); else X.driver(u.id); return; }
        if (plan && plan.id === u.id && plan.t === p.t) { Ga.go(); return; }
        if (Ga.plan(u.id, p.t)) snd('click'); else { snd('no'); if (q || R.objAt(S, p.t)) Ga.info(p); else { clearPlan(); Ga.note(W.land[p.t] ? 'There’s no way through to there.' : 'That’s the sea.'); } }
    };
    Mp.on.info = p => { if (G.S && p.t >= 0) Ga.info(p); };
    /* Ask what something is. */
    Ga.info = function (p) {
        const S = G.S, t = p.t;
        if (!S.fog[0][t]) return;
        const g = p.hero || R.heroAt(S, t), q = p.place || R.placeAt(S, t), o = p.obj || R.objAt(S, t);
        snd('page');
        if (g) { if (g.owner === 0) { if (!busy) X.driver(g.id); } else X.stranger(g); return; }
        if (q) { if (q.owner === 0) { if (q.city) { if (!busy) FL.Depot.open(q.id); } else UI.say(R.nameOf(q), [D.TOWNS[q.id].perk, h('p.mute', {style: 'margin-top:6px'}, h('i', D.TOWNS[q.id].line)), h('div', {style: 'margin-top:8px'}, 'Loyalty ', X.loyalBar(q.loyal)), q.excl >= S.week ? h('p.good', 'Exclusive contract until week ' + q.excl + '.') : h('button.btn.sm', {style: 'margin-top:8px', disabled: !R.can(me(), R.exclCost(S, q)), onclick: () => { if (R.exclusive(S, q)) { snd('took'); UI.stack[UI.stack.length - 1].close(); Ga.refresh(); } }}, 'Exclusive contract, ' + R.costText(R.exclCost(S, q)))]); } else if (!busy) X.place(q, null).then(v => remote(q, v)); return; }
        if (o) {
            const g2 = o.k === 'mob' ? o : o.done ? null : o.guard, u = hero(), v = o.k === 'mob' ? null : R.see(S, u || {seen: {}, skills: [], owner: 0, cargo: [], army: []}, o);
            UI.open({title: Ga.objName(o), x: true, clear: true, body: [h('div.row', {style: 'gap:12px;align-items:flex-start'}, h('div.plate', {style: 'padding:4px;background:linear-gradient(#8fa7ae,#8a9a5c 60%)'}, o.k === 'mob' ? UI.truck(o.u) : o.k === 'big' ? Art.pic('big', {id: o.big, s: 1.6}, {w: 58, h: 58}) : o.k === 'stray' ? UI.truck(o.unit) : Art.pic('obj', {id: o.k === 'load' ? o.res : o.k === 'park' ? o.unit : o.k, l: 'none', s: 1.3}, {w: 62, h: 54})), h('p.grow', o.k === 'mob' ? U[o.u].text : o.k === 'big' ? D.BIG.find(b => b.id === o.big).text : (v && v.text) || D.OBJ[o.k].text)), g2 ? h('p', {style: 'margin-top:8px'}, o.k === 'mob' ? '' : R.count(g2.n, g2.u) + ' won’t let just anyone near it. ', u ? h('b', UI.strength(R.heroPower(S, u), g2.n * U[g2.u].val) + '.') : '') : null]});
            return;
        }
        UI.open({title: W.road[t] ? W.RNAME[W.road[t]] : W.TNAME[W.terr[t]], x: true, clear: true, body: h('p', S.closed[t] >= S.week ? 'Under water until week ' + (S.closed[t] + 1) + '. There’s a sign.' : W.road[t] === 3 ? 'The boat. ' + (R.fx(S, 0).ferry ? 'You own the terminal, so it’s free.' : '$60, and $35 for every truck.') : W.road[t] ? 'Costs ' + W.ROAD[W.road[t]] / 100 + ' of a tile’s driving.' : W.terr[t] === 9 ? 'Too steep. Go round.' : 'Off the road, it’s ' + W.COST[W.terr[t]] / 100 + ' times as slow as the highway. Fragile freight doesn’t enjoy it.')});
    };
    const remote = function (q, v) { const S = G.S; if (v === 'war') { const on = !!me().wars[q.id]; R.war(S, 0, q.id); snd('door'); Ga.note(on ? 'You’ve stopped undercutting ' + R.nameOf(q) + '.' : 'Half price in ' + R.nameOf(q) + ' until further notice.'); Ga.refresh(); } else if (v === 'buy') { if (R.buyout(S, 0, q, null)) { snd('took'); Mp.sync(); Ga.note(R.nameOf(q) + ' is yours. They shook on it.', 'good'); Ga.refresh(); } } };

    /* ================================================================ driving */
    Ga.go = function () {
        const q = hero();
        if (busy || !q) return;
        if (!plan || plan.id !== q.id) { if (q.route && q.route.length) plan = {id: q.id, t: q.route[q.route.length - 1], route: q.route.slice()}; else { const o = R.objAt(G.S, q.t); if (o) return work(() => visit(q, o)); Ga.note('Pick somewhere to go first.'); return; } }
        if (!R.trucks(q.army)) { snd('no'); Ga.note(first(q.id) + ' has nothing to drive. Buy a truck, or borrow one from the yard.'); return; }
        return work(() => travel(q));
    };
    /* Straight out of the gate, as soon as everyone has stopped talking. */
    Ga.leave = function (id, t) { if (!Ga.plan(id, t)) return; if (busy) leaving = true; else Ga.go(); };
    const roll = {km: 0};
    const travel = async function (q) {
        const S = G.S;
        stop = false;
        // the world may have changed since the trip was planned
        const fresh = FL.trace(R.flood(S, q, {known: true}), plan.t);
        if (!fresh || !fresh.length) { q.route = null; clearPlan(); Ga.note('There’s no way through any more.'); return; }
        q.route = fresh; plan.route = fresh;
        const left = q.mp;
        while (q.route && q.route.length && !stop && q.owner === 0) {
            const t = q.route[0], last = q.route.length === 1, c = R.contact(S, q, t, !last);
            showPlan();
            if (c) {
                if (R.stepCost(S, q, t) > q.mp && c.k !== 'mate' && !(c.k === 'place')) break;
                if (c.k === 'place' && R.stepCost(S, q, t) > q.mp) break;
                const ok = await meet(q, c);
                if (q.owner !== 0) break;
                if (!ok) { q.route = null; break; }
            }
            const from = q.t, s = R.step(S, q, t);
            if (!s) { if (R.stepCost(S, q, t) <= q.mp && W.road[t] === 3) { Ga.note('You can’t afford the ferry.'); q.route = null; } else if (R.placeAt(S, t) && R.held(S, q, R.placeAt(S, t)) && R.stepCost(S, q, t) <= q.mp) Ga.note('There’s nowhere to pull up for the weekend there. ' + first(q.id) + ' will go through on Monday.'); break; }
            q.route.shift(); plan.route = q.route;
            if (++roll.km % 2) snd('tile');
            await Mp.glide(q, from, t, 105, true);
            mark();
            await happened(q, s.got);
            await X.levelUp(q);
            const o = R.objAt(S, t);
            if (o && (o.k !== 'toll' || !q.route.length || o.owner < 0)) { await visit(q, o); if (q.owner !== 0) break; if (o.k !== 'toll') { q.route = null; break; } }
            if (!q.route || !q.route.length) { await arrive(q); break; }
        }
        if (q.owner === 0 && q.route && !q.route.length) q.route = null;
        if (!q.route) { if (plan && plan.id === q.id) clearPlan(); } else if (plan) { plan.route = q.route; showPlan(); if (q.mp === left) Ga.note(first(q.id) + ' is done for the week. They’ll carry on from here.'); }
        Mp.sync(); status('');
        Ga.tip(q.cargo.length ? 4 : 2);
        // on to whoever still has some week left
        if ((q.mp < 200 || q.owner !== 0) && !S.done) { const n = R.heroes(S, 0).find(x => x !== q && x.mp >= 400 && x.rest !== S.week); if (n && !UI.stack.length && !q.route) { await Mp.wait(300); G.sel = n.id; if (!Mp.inView(n.t, 90)) Mp.centre(n.t); } else if (q.owner !== 0) G.sel = (R.heroes(S, 0)[0] || {}).id || null; }
    };
    const mark = () => Mp.sync();
    /* Things that happened on the way through a tile. */
    const happened = async function (q, got) {
        const S = G.S, paid = got.filter(g => g.k === 'paid');
        if (got.length) Ga.refresh(true);
        for (const g of got) {
            if (g.k === 'ferry') { Mp.float(q.t, '−' + R.money(g.fee), '#ffb09a'); Ga.note('The ferry: ' + R.money(g.fee) + '. The pie was extra.'); snd('water'); }
            else if (g.k === 'toll') { Mp.float(q.t, '−' + R.money(g.fee), '#ffb09a'); snd('beep'); Ga.note(R.s(S.players[g.to].name) + ' toll gantry: ' + R.money(g.fee) + '.', 'bad'); }
            else if (g.k === 'pax') { snd('gear'); await UI.say('Dropped off', ['The hitchhiker got out in ' + R.info(g.c.to).name + '. They’d told you everything they know, some of it twice.', h('p.good', {style: 'margin-top:6px'}, '+' + g.xp + ' experience, +1 favour')]); }
            else if (g.k === 'sign') { snd('took'); const d = R.info(g.place); Ga.note(d.name + ' has signed up.', 'good'); Mp.stale(); await UI.open({title: d.name + ' has signed up', x: true, body: [h('div.row', {style: 'gap:12px'}, h('div.plate', {style: 'padding:3px;background:linear-gradient(#7f9ba8,#8a9a5c 60%)'}, Art.pic(D.CITIES[g.place] ? 'city' : 'town', {id: D.CITIES[g.place] ? g.place : d.art, l: D.CITIES[g.place] ? me().livery : 'none', s: D.CITIES[g.place] ? 1.1 : 1.8}, {w: 84, h: 74})), h('div.grow', h('p', h('i', d.line)), h('p.good', {style: 'margin-top:5px'}, d.perk || 'A new depot. It could use a coat of paint.')))], buttons: [{label: 'Welcome aboard', main: true}]}).done; }
        }
        if (paid.length) {
            snd('cash');
            paid.forEach(g => Mp.float(q.t, '+' + R.money(g.pay)));
            const tot = paid.reduce((n, g) => n + g.pay, 0), xp = paid.reduce((n, g) => n + g.xp, 0), gov = paid.filter(g => g.c.gov);
            if (me().runsShown === undefined || gov.length) { me().runsShown = 1; await UI.open({title: gov.length ? 'The Government is satisfied' : 'Delivered', x: true, body: [paid.map(g => h('div.docket', {style: 'margin-bottom:5px'}, h('div.row', h('b.grow', g.c.n + ' pallets of ' + D.GOODS[g.c.g].name), h('b', R.money(g.pay))), h('div.small.mute', R.info(g.c.from).name + ' to ' + R.info(g.c.to).name + (g.late ? ', late' : ', on time') + (g.c.gov ? ', and ' + g.c.gov + ' favours' : '')))), h('p.good', '+' + xp + ' experience for ' + first(q.id) + '.')], buttons: [{label: 'Signed for', main: true}]}).done; } else Ga.note('Delivered ' + paid.map(g => D.GOODS[g.c.g].name).join(' and ') + ': ' + R.money(tot) + ' and ' + xp + ' experience.', 'good');
        }
        Ga.refresh();
    };
    /* The end of a trip. */
    const arrive = async function (q) {
        const S = G.S, p = R.placeAt(S, q.t);
        if (!p) return;
        if (p.owner === 0) {
            R.rest(S, q, p).forEach(g => { if (g.k === 'trick') { snd('gear'); Ga.note(first(q.id) + ' has learned ' + D.TRICKS[g.trick].name + '.', 'good'); } else if (g.k === 'brew') Ga.note('Thermos filled at the laneway café.', 'good'); else if (g.k === 'pub') Ga.note('A quiet one at the Birdsville pub. +2 morale.', 'good'); });
            R.dirty(S);
            if (p.city) { Ga.refresh(); await FL.Depot.open(p.id, q.id); }
        } else if (R.held(S, q, p)) { const c = {k: 'place', place: p}; await meet(q, c); }
    };

    /* ---------------------------------------------------------------- stopping at things */
    const visit = async function (q, o) {
        const S = G.S, v = R.see(S, q, o);
        if (!v) return;
        const tell = (r, sound) => { if (r && r.good) snd(sound || 'pick'); return r; };
        if (o.k === 'load' || o.k === 'stray') { const r = tell(R.visit(S, q, o), o.res === 'cash' ? 'cash' : 'pick'); Mp.float(q.t, r.text.split(' joined')[0]); Ga.note(r.text, r.good ? 'good' : ''); Ga.refresh(); return; }
        if (o.k === 'toll') { if (o.owner === 0) return; const r = tell(R.visit(S, q, o), 'beep'); Ga.note(r.text, 'good'); Ga.refresh(); return; }
        const art = o.k === 'big' ? Art.pic('big', {id: o.big, s: 2.2}, {w: 84, h: 76}) : Art.pic('obj', {id: o.k === 'park' ? o.unit : o.k, l: 'none', s: 1.5}, {w: 72, h: 62}), frame = (t, extra) => [h('div.row', {style: 'gap:12px;align-items:flex-start'}, h('div.plate', {style: 'padding:4px;background:linear-gradient(#8fa7ae,#8a9a5c 60%)'}, art), h('p.lead.grow', t)), extra];
        if (v.shop) {
            const dlg = UI.open({title: v.title, cls: 'mid', x: true, buttons: [{label: 'Done', main: true}]}), draw = () => dlg.set([frame(o.sale.length ? v.text : 'All gone. There’s a sausage sizzle.'), h('div.col', {style: 'margin-top:10px'}, o.sale.map((g, i) => { const c = R.gearPrice(g); return h('div.plate.row', UI.icon(FL.M.iconOf.gear(g), {w: 34, h: 32}), h('div.grow', h('b.gold', D.GEAR[g].name), h('div.small', UI.gearText(g)), h('i.small.mute', D.GEAR[g].text)), h('button.btn.main', {disabled: me().res.cash < c, onclick: () => { const r = R.visit(S, q, o, i); if (r.good) { snd('cash'); Ga.refresh(true); draw(); } }}, R.money(c))); }))]);
            draw(); await dlg.done; return;
        }
        if (v.recruit) { const c = Math.round(U[o.unit].cost.cash * 0.8), max = Math.min(o.stock, Math.floor(me().res.cash / c)), fits = R.fits(q.army, o.unit); let n = 0; if (max > 0 && fits) n = await UI.howMany(v.title + ': ' + v.text, max, max, {note: k => [UI.truck(o.unit, me().livery), R.exact(k, o.unit) + ' for ' + R.money(k * c)]}); else await UI.say(v.title, frame(v.text, h('p.mute', {style: 'margin-top:8px'}, !o.stock ? '' : fits ? 'They want ' + R.money(c) + ' each, which you don’t have.' : 'There’s no empty space in the convoy.'))); if (n) { const r = tell(R.visit(S, q, o, n), 'hire'); Ga.note(r.text, 'good'); } Ga.refresh(); return; }
        if (v.opts) { const a = await UI.open({title: v.title, cls: 'choice', body: frame(v.text), buttons: v.opts.map((x, i) => ({label: x.label, note: x.note, off: x.off, v: i, main: !x.off && i === 0})).concat(v.leave ? [{label: 'Not today', v: -1, cls: 'quiet'}] : [])}).done; if (a === -1 || a === undefined) return; const r = tell(R.visit(S, q, o, a), 'gear'); if (r) await result(v.title, r, frame); await X.levelUp(q); Ga.refresh(); return; }
        const was = v.text, r = tell(R.visit(S, q, o), o.k === 'wash' || o.k === 'lookout' ? 'water' : 'gear');
        if (r.seen) Mp.reveal(r.seen);
        Mp.sync(); Ga.refresh();
        if (!r.good && ['roadhouse', 'van', 'wash', 'lookout', 'big'].includes(o.k)) { Ga.note(r.text || was); return; }
        await result(v.title, r, frame, was);
        if (o.k === 'big' && r.clue && me().clues === 1) Mp.redraw();
        await X.levelUp(q);
    };
    const result = (title, r, frame, was) => { const g = r.gear; return UI.open({title, x: true, body: [frame(was || r.text), was && r.text && r.text !== was ? h('p', {cls: r.good ? 'good' : '', style: 'margin-top:8px'}, r.text) : null, g ? h('div.plate.row', {style: 'margin-top:8px'}, UI.icon(FL.M.iconOf.gear(g), {w: 40, h: 38}), h('div', h('b.gold', D.GEAR[g].name), h('div.small', UI.gearText(g)), h('i.small.mute', D.GEAR[g].text))) : null, r.trick ? h('div.plate.row', {style: 'margin-top:8px'}, UI.icon(FL.M.iconOf.trick(r.trick), {w: 34, h: 34}), h('div.small', D.TRICKS[r.trick].text)) : null, r.skill ? h('div.plate.row', {style: 'margin-top:8px'}, UI.icon(FL.M.iconOf.skill(r.skill), {w: 34, h: 34}), h('div.small', D.SKILLS[r.skill].name)) : null], buttons: [{label: 'Good', main: true}]}).done; };
    Ga.dig = q => work(async () => { const r = R.dig(G.S, q); snd('dig'); await Mp.wait(700); if (r.gear) { snd('win'); await UI.open({title: 'Found it', cls: 'mid', body: [h('div.row', {style: 'gap:14px'}, UI.icon('g_pallet', {w: 40, h: 38, k: Art.scale() + 1}), h('p.lead.grow', r.text)), h('p', {style: 'margin-top:8px'}, UI.gearText('pallet') + ' Or take it to one of your depots and build something enormous.')], buttons: [{label: 'Well, well', main: true}]}).done; } else Ga.note(r.no ? r.text : 'You dug a hole. In it: ' + r.text.charAt(0).toLowerCase() + r.text.slice(1)); });

    /* ================================================================ somebody in the way. Returns true if the road is clear */
    const meet = async function (q, c) {
        const S = G.S;
        if (c.k === 'mate') { await X.meet(q, c.hero); return false; }
        if (c.k === 'hero') {
            const O = S.players[c.hero.owner];
            if (R.truced(S, 0, c.hero.owner)) { Ga.note('You have a truce with ' + O.name + '. ' + first(c.hero.id) + ' waves.'); return false; }
            return await fight(q, {hero: c.hero}, {title: D.DRIVERS[c.hero.id].name, sub: O.name, text: '“' + (D.RIVALS[O.id] ? D.RIVALS[O.id].meet[(S.week + q.beat) % 2] : 'Evening.') + '”'});
        }
        if (c.k === 'mob' || c.k === 'guard') {
            const o = c.obj, g = o.k === 'mob' ? o : o.guard, j = R.wouldJoin(S, q, g.u, g.n), clear = () => { if (o.k === 'mob') delete S.objs[o.id]; else o.guard = null; R.dirty(S); };
            if (g.asked === undefined) g.asked = R.rnd(S) < j.keen ? 1 : 0;
            const what = c.k === 'guard' ? Ga.objName(o) : null, face = [h('div.row', {style: 'gap:12px;align-items:flex-start'}, h('div.plate', {style: 'padding:6px 4px'}, UI.truck(g.u)), h('p.lead.grow', (what ? what + ', and ' + R.low(R.count(g.n, g.u)) + ' looking after it. ' : '') + U[g.u].text))];
            if (g.asked && R.fits(q.army, g.u)) {
                const a = await UI.ask(R.count(g.n, g.u), face.concat(h('p', {style: 'margin-top:8px'}, j.ratio > 4 ? 'They like the look of your convoy. They’d come along' + (j.ask ? ' for ' + R.money(j.ask) : '') + '.' : 'They’re between jobs. They’d come along for ' + R.money(j.ask) + '.')), [{label: 'Sign them up', note: R.money(j.ask), off: me().res.cash < j.ask, v: 'join', main: true}, {label: 'No, we’ll have it out', note: UI.strength(R.heroPower(S, q), g.n * U[g.u].val), v: 'fight'}, {label: 'Leave them be', cls: 'quiet'}], {cls: 'choice', x: true});
                if (a === 'join') { me().res.cash -= j.ask; R.addTo(q.army, g.u, g.n); clear(); snd('hire'); Ga.note(R.exact(g.n, g.u) + (g.n === 1 ? ' has' : ' have') + ' joined the convoy.', 'good'); return true; }
                if (a !== 'fight') return false;
            } else if (R.runsAway(S, q, g.u, g.n)) {
                const a = await UI.ask(R.count(g.n, g.u), face.concat(h('p', {style: 'margin-top:8px'}, 'They’ve seen what you’re driving and remembered they’ve got somewhere to be.')), [{label: 'Let them go', v: 'go', main: true, note: 'The road’s clear'}, {label: 'Insist', v: 'fight', note: 'For the experience'}, {label: 'Turn round', cls: 'quiet'}], {cls: 'choice', x: true});
                if (a === 'go') { clear(); return true; }
                if (a !== 'fight') return false;
            }
            return await fight(q, {obj: o}, {title: R.count(g.n, g.u), text: what ? 'They’re looking after: ' + what.toLowerCase() + '.' : U[g.u].text});
        }
        // somebody's town
        const p = c.place;
        for (let k = 0; k < 6; k++) {
            const v = await X.place(p, q);
            if (v === 'drop') { await happened(q, R.deliver(S, q, p)); await X.levelUp(q); continue; }
            if (v === 'war') { remote(p, v); continue; }
            if (v === 'buy') { if (R.buyout(S, 0, p, q)) { snd('took'); await took(p, 'buy'); return true; } continue; }
            if (v !== 'fight') return false;
            for (let i = 0; i < 12; i++) {
                const d = R.defender(S, p);
                if (!d) break;
                if (d.empty) { R.sendHome(S, d.hero); continue; }
                if (!(await fight(q, d, {title: R.nameOf(p), sub: p.owner >= 0 ? S.players[p.owner].name : 'Local carriers', text: d.hero ? D.DRIVERS[d.hero.id].name + ' is in the yard.' : p.owner >= 0 ? 'The yard crew have put their tea down.' : 'The locals were here first, and have said so.'}))) return false;
            }
            const was = p.owner;
            R.capture(S, p, 0, 'fight', q);
            snd('took');
            await took(p, 'fight', was);
            return true;
        }
        return false;
    };
    const took = async function (p, how, was) { const S = G.S, d = R.info(p.id); Mp.sync(); Ga.refresh(); const r = was > 0 && D.RIVALS[S.players[was].id]; await UI.open({title: d.name + ' is yours', x: true, body: [h('div.row', {style: 'gap:12px;align-items:flex-start'}, h('div.plate', {style: 'padding:3px;background:linear-gradient(#7f9ba8,#8a9a5c 60%)'}, Art.pic(p.city ? 'city' : 'town', {id: p.city ? p.id : d.art, l: p.city ? me().livery : 'none', s: p.city ? 1.2 : 1.9}, {w: 92, h: 82})), h('div.grow', h('p', h('i', d.line)), h('p.good', {style: 'margin-top:5px'}, p.city ? 'A new depot. You can manage another driver, too.' : d.perk), how === 'buy' ? h('p.small.mute', 'They shook on it and handed over the keys. There are eleven keys. Two of them fit.') : null)), r ? h('div.row', {style: 'margin-top:8px'}, UI.portrait(S.players[was].id, UI.smallK()), h('p', '“' + r.lose[0] + '”')) : null], buttons: [{label: 'Lovely', main: true}]}).done; };

    /* A showdown somebody on your side started. */
    const fight = async function (q, foe, o) {
        const S = G.S, B = R.showdown(S, q, foe), theirs = foe.obj ? B.before[1] : foe.hero ? R.heroPower(S, foe.hero) : FL.AI.foesAt(S, foe.place);
        const a = await X.versus(B, Object.assign({odds: UI.strength(R.heroPower(S, q), theirs), buttons: [{label: 'Showdown', main: true, v: 'play', icon: 'fist'}, {label: 'Quick result', v: 'quick', icon: 'clock'}, {label: 'Drive on', v: null, cls: 'quiet'}]}, o));
        if (!a) return false;
        return await settle(B, a, 0, q);
    };
    /* Play it out, then tidy up. side is which one is you. Returns true if you won. */
    const settle = async function (B, how, side, q) {
        const S = G.S;
        if (how === 'play') {
            const r = await FL.Duel.play(B, side);
            if (r !== 'over') { await leave(B, r, side, q); return false; }
        } else B.runOut();
        const id = q ? q.id : null, res = R.settle(S, B), gone = id && S.heroes[id].owner !== 0;
        Mp.sync(); Ga.refresh();
        await X.result(B, res, side);
        if (!gone && q) await X.levelUp(q);
        if (gone && G.sel === id) { G.sel = (R.heroes(S, 0)[0] || {}).id || null; clearPlan(); }
        Ga.refresh();
        return B.win === side;
    };
    /* Paid up or gave up halfway. */
    const leave = async function (B, r, side, q) {
        const S = G.S, m = B.meta, L = [B.left(0), B.left(1)], other = side ? S.heroes[m.a] : m.hero ? S.heroes[m.hero] : null;
        q.mana = Math.max(0, Math.round(B.sides[side].coffee));
        if (other) other.army = L[1 - side].army; else if (m.obj) { const o = S.objs[m.obj], g = o.k === 'mob' ? o : o.guard; g.n = Math.max(1, R.trucks(L[1].army)); } else if (m.place && !side) { S.places[m.place].army = L[1].army.map((a, i) => m.crew.includes(i) ? null : a); if (m.crew.length) S.places[m.place].crewBeat = 0; }
        q.army = L[side].army;
        if (r === 'settle') { const c = R.settleUpPrice(S, q); if (!R.settleUp(S, q, other ? other.owner : -1)) me().res.cash -= Math.min(c, me().res.cash); R.trimLoad(S, q); Ga.note('You paid ' + R.money(c) + ' and everybody agreed it never happened.'); Mp.centre(q.t); } else { R.sendHome(S, q); if (G.sel === q.id) G.sel = (R.heroes(S, 0)[0] || {}).id || null; Ga.note(first(q.id) + ' has gone home. The trucks have gone somewhere else.', 'bad'); }
        clearPlan(); R.dirty(S); Mp.sync(); Ga.refresh();
    };
    /* A showdown somebody else started. */
    const defend = async function (e) {
        const S = G.S, B = e.B, g = e.foe.hero, p = e.foe.place, A = S.players[e.h.owner], c = g ? R.settleUpPrice(S, g) : 0, road = g && !B.meta.siege;
        Mp.centre(B.meta.t); snd('horn'); await Mp.wait(350);
        const a = await X.versus(B, {title: (g ? first(g.id) + ' has company' : R.nameOf(p) + ' has visitors'), sub: A.name, text: '“' + D.RIVALS[A.id].meet[S.week % 2] + '”', odds: UI.strength(g ? R.heroPower(S, g) : FL.AI.foesAt(S, p), R.heroPower(S, e.h)), buttons: [{label: 'Showdown', main: true, v: 'play', icon: 'fist'}, {label: 'Quick result', v: 'quick', icon: 'clock'}, road ? {label: 'Pay them off', note: R.money(c), off: me().res.cash < c || !R.cities(S, 0).length, v: 'pay'} : null].filter(Boolean)});
        if (a === 'pay' && R.settleUp(S, g, e.h.owner)) { B.away = true; Ga.note(first(g.id) + ' has paid ' + R.money(c) + ' and gone home the long way.'); return; }
        if (a === 'play') { const r = await FL.Duel.play(B, 1); if (r !== 'over') { await leave(B, r, 1, g); B.away = true; return; } } else B.runOut();
        e.mine = true;
    };

    /* ================================================================ the end of the week */
    Ga.endWeek = async function () {
        const S = G.S;
        if (busy || !S || S.done || UI.stack.length) return;
        // anybody with a trip planned keeps driving
        for (const q of R.heroes(S, 0)) if (q.route && q.route.length && q.mp >= 150 && q.rest !== S.week && R.trucks(q.army)) { Ga.select(q.id, true); await Mp.wait(260); await Ga.go(); if (UI.stack.length || S.done) return; }
        const idle = R.heroes(S, 0).filter(q => q.mp > R.maxMp(S, q) * 0.45 && q.rest !== S.week);
        if (UI.opts.askEnd && idle.length) { const a = await UI.ask('End the week?', idle.map(q => first(q.id)).join(' and ') + (idle.length > 1 ? ' still have' : ' still has') + ' a fair bit of week left.', [{label: 'End it anyway', v: 1, main: true}, {label: 'Go back', v: 2}], {x: true}); if (a !== 1) { if (a === 2) Ga.select(idle[0].id, true); return; } }
        snd('door');
        await work(async () => {
            clearPlan();
            let r = R.endTurn(S);
            while (r === 'next' && !S.done) { await rival(S.turn); r = R.endTurn(S); }
            $('turn').hidden = true;
            await monday();
        });
    };
    /* Watch somebody else have their go. */
    const rival = async function (p) {
        const S = G.S, P = S.players[p], T = $('turn');
        T.hidden = false; T.textContent = '';
        T.append(UI.face(P.id, {k: UI.smallK()}), h('div', h('div', P.name), h('div.small.mute', 'is having a think')));
        await new Promise(ok => setTimeout(ok, UI.opts.speed ? 30 : 0));
        const seen = {};
        for (const e of FL.AI.turn(S, p)) {
            if (e.k === 'step') {
                const a = R.watching(S, 0, e.from), b = R.watching(S, 0, e.t);
                if ((a || b) && UI.opts.speed) { if (!seen[e.h.id] && !Mp.inView(e.t, 60)) { Mp.centre(e.t); await Mp.wait(260); } seen[e.h.id] = 1; if (!Mp.inView(e.t, 30)) Mp.centre(e.t); await Mp.glide(e.h, e.from, e.t, 62); } else { const dx = e.t % W.w - e.from % W.w, dy = ((e.t / W.w) | 0) - ((e.from / W.w) | 0); for (let d = 0; d < 8; d++) if (W.DX[d] === dx && W.DY[d] === dy) e.h.dir = d; }
            } else if (e.k === 'battle') { if (e.B.sides[1].owner === 0) { T.hidden = true; await defend(e); T.hidden = false; fights.push(e); } } else if (e.k === 'settled') {
                if (e.B.sides[1].owner === 0) { T.hidden = true; const g = e.foe.hero; Mp.sync(); if (!R.heroes(S, 0).some(x => x.id === G.sel)) G.sel = (R.heroes(S, 0)[0] || {}).id || null; Ga.refresh(); await X.result(e.B, e.res, 1); if (g && g.owner === 0) await X.levelUp(g); T.hidden = false; }
            } else if (e.k === 'took' && R.watching(S, 0, W.byId[e.place.id].t)) { snd('took'); Mp.stale(); Mp.redraw(); Mp.float(W.byId[e.place.id].t, P.short + ' has taken ' + R.nameOf(e.place), UI.livery(P.livery).l); await Mp.wait(420); }
        }
        Mp.stale(); Mp.sync();
    };
    const fights = [];
    /* A new week: the paper, the post, and anything that needs an answer. */
    const monday = async function () {
        const S = G.S;
        FL.Main.save('auto');
        const news = S.news.length, big = S.news.some(n => n.big);
        if (!R.heroes(S, 0).some(q => q.id === G.sel)) G.sel = (R.heroes(S, 0)[0] || {}).id || null;
        Mp.sync(); Ga.refresh(); status(''); snd('week');
        if (UI.opts.speed && !S.done) { const b = h('div#newweek', h('span', 'Week ' + S.week), h('small', R.weekOf(S) === 1 ? 'The month of ' + D.MONTHS[S.month].name : S.last ? S.last - S.week + ' to go' : '')); $('mapwrap').append(b); setTimeout(() => b.remove(), 1500); await Mp.wait(650); }
        if (S.done) { await X.end(); FL.Main.title(); return; }
        const q = hero(); if (q && !Mp.inView(q.t, 60)) Mp.centre(q.t);
        if (news && (UI.opts.news || big)) await X.monday(); else S.news.slice(0, 3).forEach(n => Ga.note(n.text));
        for (const x of R.heroes(S, 0)) await X.levelUp(x);
        for (const ev of S.pending.slice()) { if (FL.EVENTS[ev.k]) await X.event(ev); else S.pending.splice(S.pending.indexOf(ev), 1); }
        if (q && q.route && q.route.length) { plan = {id: q.id, t: q.route[q.route.length - 1], route: q.route.slice()}; }
        FL.Main.save('auto');
        Ga.tip(5);
    };

    /* ================================================================ a word of advice, once each */
    Ga.tip = function (i) {
        const S = G.S;
        if (!S || !D.SCENARIOS[S.scen].learn || S.tips[i] || S.week > 9) return;
        const need = [true, true, S.week < 9, true, Object.values(S.objs).some(o => o.guard && S.fog[0][o.t]), S.week >= 3][i];
        if (!need) return;
        S.tips[i] = 1;
        const t = D.TIPS[i], H = $('hint');
        H.textContent = '';
        const p = h('div.paper', UI.icon(['driver', 'pallet', 'map', 'spanner', 'fist', 'clock'][i], {w: 34, h: 34}), h('div.grow', h('b.gold', t[0]), h('div.small', UI.tap(t[1]))), h('button.btn.sm', {onclick: () => { p.remove(); snd('click'); }}, 'Right'));
        if (UI.stack.length) { const d = UI.stack[UI.stack.length - 1]; d.body.prepend(h('div', {style: 'margin-bottom:8px'}, p)); p.style.cssText = 'display:flex;gap:10px;align-items:flex-start'; } else H.append(p);
    };

    /* ================================================================ menu and keys */
    Ga.menu = async function () {
        if (UI.stack.length) return;
        const a = await UI.open({title: 'Smoko', cls: 'choice', x: true, body: h('p.center.mute', R.date(G.S) + '. ' + D.SCENARIOS[G.S.scen].name + ', ' + D.LEVELS[G.S.level].name.toLowerCase() + '.'), buttons: [{label: 'Back to work', main: true}, {label: 'Save', v: 'save', off: busy > 0}, {label: 'Load', v: 'load', off: busy > 0}, {label: 'How to play', v: 'how'}, {label: 'Settings', v: 'set'}, {label: 'Quit to the front gate', v: 'quit', off: busy > 0, cls: 'quiet'}]}).done;
        if (a === 'save') await FL.Main.slots(true); else if (a === 'load') await FL.Main.slots(false); else if (a === 'how') await X.howto(); else if (a === 'set') await X.settings(); else if (a === 'quit') { FL.Main.save('auto'); FL.Main.title(); }
    };
    window.addEventListener('keydown', e => {
        if (!G.S || UI.stack.length || $('game').hidden || e.ctrlKey || e.metaKey || e.altKey || document.activeElement && document.activeElement.tagName === 'INPUT') return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (e.repeat && !'+-='.includes(k)) return;
        if (busy) { if (k === 'Escape' || k === ' ') { stop = true; e.preventDefault(); } return; }
        const f = {n: Ga.next, Tab: Ga.next, Enter: Ga.go, ' ': Ga.go, e: Ga.endWeek, d: Ga.nextDepot, h: () => hero() && X.driver(G.sel), t: () => hero() && X.tricks(hero()), b: () => X.books(), r: () => X.rivals(), f: () => X.freight(), m: () => X.atlas(), c: () => hero() && Mp.centre(hero().t), Escape: () => { if (plan) { const q = hero(); if (q) q.route = null; clearPlan(); } else Ga.menu(); }, '+': () => Mp.zoom(Mp.cam.z + 1), '=': () => Mp.zoom(Mp.cam.z + 1), '-': () => Mp.zoom(Mp.cam.z - 1), z: () => { const q = hero(); if (q) { q.rest = q.rest === G.S.week ? 0 : G.S.week; Ga.refresh(); if (q.rest) Ga.next(); } }}[k];
        if (f && !(k === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON') && !(k === ' ' && document.activeElement && document.activeElement.tagName === 'BUTTON')) { e.preventDefault(); f(); }
    });

    /* Put a game on the table, new or old. */
    Ga.start = async function (S, fresh) {
        G.S = S; G.sel = null; plan = null; busy = 0; leaving = false;
        $('log').textContent = ''; $('hint').textContent = ''; $('turn').hidden = true;
        Ga.build();
        UI.skin(me().livery);
        const l = R.heroes(S, 0); G.sel = l.length ? l[0].id : null;
        $('title').hidden = true; $('duel').hidden = true; $('game').hidden = false;
        Mp.cam.z = Mp.best(); Mp.size(); Mp.sync();
        const at = l[0] ? l[0].t : me().hq ? W.byId[me().hq].t : 5400;
        Mp.centre(at, true);
        Ga.refresh(); FL.Snd.music('road'); Mp.focus();
        if (fresh) { const Q = D.SCENARIOS[S.scen]; await UI.open({title: Q.name, cls: 'mid', body: [h('div.row', {style: 'gap:14px;align-items:flex-start'}, G.sel ? UI.portrait(G.sel) : null, h('div.grow', h('p.lead', Q.text), h('p.gold', {style: 'margin-top:8px'}, h('b', Q.goal)))), h('p.small.mute', {style: 'margin-top:8px'}, 'Nobody will start anything until week ' + (S.pax + 1) + '. Use the time.')], buttons: [{label: 'Start the engine', main: true, snd: 'horn'}]}).done; FL.Main.save('auto'); Ga.tip(0); }
        for (const ev of S.pending.slice()) if (FL.EVENTS[ev.k]) await X.event(ev);
        for (const q of R.heroes(S, 0)) await X.levelUp(q);
    };
})();
