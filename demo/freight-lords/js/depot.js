/* A depot: the picture of the yard, and everything you can do from the front counter. */
(function () {
    'use strict';
    const FL = window.FL, D = FL.D, W = FL.W, R = FL.R, UI = FL.UI, Art = FL.Art, U = D.UNITS, B = D.BUILDINGS, h = UI.h, X = FL.X, G = FL.G, M = FL.M, Dp = FL.Depot = {};
    const snd = id => FL.Snd.play(id), Y = M.YARD, me = () => G.S.players[0];
    const bname = (q, b) => b === 'special' ? D.CITIES[q.id].special.name : B[b].name, btext = (q, b) => b === 'special' ? D.CITIES[q.id].special.text : B[b].text;
    const heroesAt = q => R.herosAt(G.S, W.byId[q.id].t).filter(x => x.owner === 0);
    const top = (q, b) => !!q.built[b] && !Y.swap.some(s => { const i = s.indexOf(b); return i >= 0 && s.slice(i + 1).some(x => q.built[x]); });

    /* ---------------------------------------------------------------- the picture */
    const picture = function (q, act) {
        const l = me().livery, c = Art.canvas(Y.w, Y.h), g = c.getContext('2d'), cap = h('div.cap'), box = h('div.diorama', c, cap);
        let spots = [], hot = null;
        g.imageSmoothingEnabled = false;
        const size = () => { const w = box.parentElement ? box.parentElement.clientWidth - 24 : 600, d = devicePixelRatio || 1, k = Math.max(1, Math.min(Math.floor(w * d / Y.w), Math.floor(innerHeight * 0.56 * d / Y.h))); box.style.width = Y.w * k / d + 'px'; box.style.margin = '0 auto'; };
        const need = (job, a) => { const s = Art.get(job, a, 9); if (!s) Art.load(job, a, 9).then(() => { if (c.isConnected) draw(); }); return s; };
        const draw = function () {
            size();
            const bg = need('yard', {id: q.id, l, w: Y.w, h: Y.h, hz: Y.hz});
            if (bg) g.drawImage(bg.c, 0, 0); else { g.fillStyle = '#6d6a66'; g.fillRect(0, 0, Y.w, Y.h); }
            spots = [];
            const put = (s, x, y, b) => { if (!s) return; g.drawImage(s.c, x - s.ox, y - s.oy); if (b) { spots.push({s, x, y, b}); if (hot === b) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.28; g.drawImage(s.c, x - s.ox, y - s.oy); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } } };
            Object.keys(Y.at).filter(b => top(q, b)).map(b => [b, Y.at[b]]).sort((a, b) => a[1][1] - b[1][1]).forEach(e => {
                const b = e[0], x = e[1][0], y = e[1][1], u = B[b].unit;
                put(need('depot', {id: b === 'special' ? q.id : b, l}), x, y, b);
                if (u && u !== 'reefer' && u !== 'train') { const n = Math.min(3, Math.floor(q.stock[u] || 0)); for (let i = 0; i < n; i++) put(need('parked', {u, l}), x - 15 + i * 15, y + 1 + i * 2, b); }
            });
            // whoever is parked in the yard, out on the road, on the left
            heroesAt(q).slice(0, 4).forEach((x, i) => put(need('parked', {u: FL.Map.lead(x.army), l, yaw: 0, s: 0.62}), 180 + i * 78, 176));
        };
        const find = e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * Y.w, y = (e.clientY - r.top) / r.height * Y.h; for (let i = spots.length - 1; i >= 0; i--) { const s = spots[i]; if (s.s.hit && s.s.hit(x - s.x + s.s.ox, y - s.y + s.s.oy)) return s.b; } return null; };
        const say = b => { cap.textContent = ''; if (b) cap.append(h('b', bname(q, b)), '. ' + btext(q, b)); cap.hidden = !b; };
        c.onpointermove = e => { const b = find(e); if (b !== hot) { hot = b; c.style.cursor = b ? 'pointer' : ''; say(b); draw(); } };
        c.onpointerleave = () => { hot = null; say(null); draw(); };
        c.onclick = e => { const b = find(e); if (b) { snd('click'); act(b); } };
        say(null);
        setTimeout(draw, 0);
        return {box, draw};
    };

    /* ---------------------------------------------------------------- the counter */
    Dp.open = function (id, heroId) {
        const S = G.S, q = S.places[id], t = W.byId[id].t, d = D.CITIES[id];
        if (!q || q.owner !== 0) return Promise.resolve();
        let who = heroId || (G.sel && S.heroes[G.sel].t === t ? G.sel : null);
        FL.Snd.music('yard'); snd('door');
        const dlg = UI.open({title: d.name, sub: d.line, cls: 'full', x: true, onclose: () => { heroesAt(q).forEach(x => R.trimLoad(S, x)); R.dirty(S); FL.Snd.music('road'); FL.Game.refresh(); }, onkey: e => { const k = {b: 'build', t: 'trucks', f: 'freight', h: 'people', p: 'business'}[e.key.toLowerCase()]; if (k) { go[k](); return true; } }});
        const cur = () => { const l = heroesAt(q); return l.find(x => x.id === who) || l[0] || null; };
        const done = () => { R.dirty(S); draw(); FL.Game.refresh(true); };
        const go = {
            build: () => Dp.build(q, done), trucks: u => Dp.trucks(q, cur(), done, u), freight: () => Dp.dock(q, cur(), done).then(r => { if (r) { dlg.close(); FL.Game.leave(r.id, r.t); } }), people: () => Dp.people(q, h2 => { if (h2) who = h2.id; done(); }), business: () => Dp.business(q, done),
            info(b) { const y = q.school && {train1: 0, train2: 1, train3: 2}[b], body = [h('p.lead', btext(q, b))]; if (y !== undefined && y !== null) { const l = ['train1', 'train2', 'train3'].flatMap((k, i) => q.built[k] ? q.school[i] : []); body.push(h('div.tricks', {style: 'margin-top:8px'}, l.map(k => h('div.trick', UI.icon(M.iconOf.trick(k), {w: 30, h: 30}), h('div', h('b', D.TRICKS[k].name), h('div.small', D.TRICKS[k].text)))))); } UI.say(bname(q, b), body, {cls: y !== undefined && y !== null ? 'mid' : ''}); }
        };
        const act = b => { const u = B[b].unit; if (u) go.trucks(u); else if (b === 'crib') go.people(); else if (/^ware/.test(b)) go.freight(); else if (/^(counter|sales|cargo)/.test(b)) go.business(); else if (/^shop/.test(b)) go.trucks('fit'); else if (b === 'bowser') go.business(); else go.info(b); };
        const pic = picture(q, act), rest = h('div.col', {style: 'gap:8px;margin-top:8px'});
        dlg.set([pic.box, rest]);
        const cmd = (k, icon, label, note, n) => h('button.btn', {onclick: () => { snd('click'); go[k](); }}, UI.icon(icon, {w: 30, h: 26, k: UI.smallK() + (innerWidth > 760 ? 0 : 0)}), h('span', label), h('small', note), n ? h('span.bdg', n) : null);
        function draw() {
            pic.draw();
            const P = me(), l = heroesAt(q), x = cur(), dr = R.drift(S, q), can = Object.keys(B).filter(b => R.canBuild(S, q, b).ok).length, stock = Object.keys(q.stock).reduce((n, u) => n + Math.floor(q.stock[u] || 0), 0), crew = R.crew(S, q);
            if (x) who = x.id;
            const A = UI.armies([{army: q.army, l: P.livery}].concat(x ? [{army: x.army, l: P.livery}] : []), () => { R.dirty(S); if (x) R.trimLoad(S, x).forEach(c => FL.Game.note('No room left for the ' + D.GOODS[c.g].name + '.')); FL.Game.refresh(true); });
            const all = (from, to) => { from.forEach((a, i) => { if (a && R.fits(to, a.u)) { R.addTo(to, a.u, a.n); from[i] = null; } }); snd('door'); done(); };
            rest.textContent = '';
            rest.append(...[
                h('div.dcmd', cmd('build', 'spanner', 'Build', q.builtWk === S.week ? 'Done for the week' : can ? can === 1 ? 'One thing you can afford' : can + ' things you can afford' : 'Nothing you can afford', q.builtWk !== S.week && can ? '!' : null), cmd('trucks', 'truck', 'Trucks', stock ? stock + ' for sale' : 'Sold out'), cmd('freight', 'pallet', 'Freight', q.freight.length ? q.freight.length + ' waiting' : 'Nothing waiting', x && R.bestLoad(S, x, q) ? '!' : null), cmd('people', 'driver', 'Drivers', q.built.crib ? P.drivers.length + ' of ' + R.maxDrivers(S, 0) : 'Needs a crib room'), cmd('business', 'cash', 'Business', R.money(R.cityIncome(S, q)) + ' a week')),
                h('div.row.wrap.small', {style: 'gap:4px 16px'}, h('span', 'Loyalty ', h('b', {cls: dr.n < 0 ? 'bad' : ''}, Math.round(q.loyal)), dr.held ? ' (exclusive contract)' : dr.n < 0 ? ' and falling' : ''), q.strike >= S.week ? h('b.bad', 'On strike until week ' + (q.strike + 1)) : null, crew.length ? h('span.mute', {tip: 'They defend the depot for nothing, and never leave it.'}, 'Yard crew: ' + crew.map(c => R.low(R.exact(c.n, c.u))).join(', ')) : null, l.length > 1 ? h('span.row', l.map(y => h('button.chip', {cls: y === x ? 'sel' : '', style: 'width:40px;height:40px', tip: D.DRIVERS[y.id].name, onclick: () => { who = y.id; draw(); }}, UI.face(y.id, {k: 1, w: 40, h: 40, crop: true})))) : null, h('div.end', A.tools)),
                h('div.yardrow', h('div.center.small', h('b.gold', 'In the yard'), x ? h('button.btn.sm', {style: 'margin-top:4px', tip: 'Everyone into the convoy, if there’s room.', onclick: () => all(q.army, x.army)}, 'Take all') : null), A.rows[0]),
                x ? h('div.yardrow', h('button.center.small', {style: 'background:none;border:0;padding:0', onclick: () => X.driver(x.id).then(draw)}, h('div.row', {style: 'justify-content:center'}, h('div.chip.hero.sel', {style: 'width:50px'}, UI.face(x.id, {k: UI.smallK()}))), h('b', X.first(x.id))), A.rows[1]) : h('p.small.mute.center', 'No driver here. Trucks you buy will wait in the yard and guard the place.')]);
        }
        draw();
        FL.Game.tip(3);
        return dlg.done;
    };

    /* ---------------------------------------------------------------- building */
    Dp.build = function (q, after) {
        const S = G.S, dlg = UI.open({title: 'Build at ' + R.nameOf(q), sub: q.builtWk === S.week ? 'One job a week, and this week’s is done' : 'One job a week', cls: 'full', x: true, buttons: [{label: 'Done', main: true}]});
        const draw = function () {
            const l = Object.keys(B).map(b => ({b, c: R.canBuild(S, q, b)})).filter(x => !x.c.hide).map(x => Object.assign(x, {k: q.built[x.b] ? 3 : x.c.ok ? 0 : x.c.busy || x.c.cost ? 1 : 2})).sort((a, b) => a.k - b.k);
            dlg.set(h('div.builds', l.map(x => h('button.bld', {cls: ['can', x.c.busy ? 'no' : 'cost', 'no', 'done'][x.k], tip: '<b>' + UI.esc(bname(q, x.b)) + '</b><br>' + UI.esc(btext(q, x.b)) + (q.built[x.b] ? '' : '<br>' + R.costText(R.buildCost(S, q, x.b))), onclick: () => { snd('click'); one(x.b); }}, h('div.pic', Art.pic('depot', {id: x.b === 'special' ? q.id : x.b, l: me().livery}, {w: 104, h: 56, k: UI.smallK()})), h('div.nm', bname(q, x.b), h('small', q.built[x.b] ? 'Built' : x.k === 0 ? R.costText(R.buildCost(S, q, x.b)) : x.c.why))))));
        };
        const one = async function (b) {
            const c = R.canBuild(S, q, b), cost = R.buildCost(S, q, b);
            const v = await UI.open({title: bname(q, b), x: true, clear: true, body: [h('div.plate.row', {style: 'justify-content:center;background:linear-gradient(#6f8da0,#a59c86 68%,#8c8472);padding:6px;margin-bottom:8px'}, Art.pic('depot', {id: b === 'special' ? q.id : b, l: me().livery}, {w: 116, h: 84})), h('p.lead', btext(q, b)), q.built[b] ? h('p.good', {style: 'margin-top:6px'}, 'Already built.') : h('div', {style: 'margin-top:8px'}, UI.costRow(cost)), !q.built[b] && !c.ok ? h('p.bad', {style: 'margin-top:6px'}, c.why + '.') : null], buttons: q.built[b] ? [{label: 'OK', main: true}] : [{label: 'Build it', main: true, off: !c.ok, v: 1}, {label: 'Not now'}]}).done;
            if (v && R.build(S, q, b)) { snd('build'); const got = heroesAt(q).flatMap(x => R.school(S, x, q).map(t => X.first(x.id) + ' has learned ' + D.TRICKS[t].name + '.')); got.forEach(t => FL.Game.note(t, 'good')); if (b === 'big') { snd('win'); UI.say('The Big Pallet', 'It’s forty metres tall and it’s gold. Nobody knows what it’s for. Everybody knows where it is.'); } dlg.close(); after(); }
        };
        draw();
        return dlg.done;
    };

    /* ---------------------------------------------------------------- trucks for sale, and trucks to be made better */
    Dp.trucks = function (q, hero, after, focus) {
        const S = G.S, dlg = UI.open({title: 'Trucks', sub: 'New stock arrives in the first week of each month', cls: 'wide', x: true, buttons: [{label: 'Done', main: true}], onclose: () => after()});
        let tab = focus === 'fit' ? 'fit' : 'buy', toYard = !hero;
        const qty = {};
        const draw = function () {
            const P = me(), army = toYard ? q.army : hero.army, lots = D.LOTS.filter(b => q.built[b]);
            const T = h('div.row.wrap', UI.tab([['buy', 'Buy'], ['fit', 'Fit out']], tab, t => { tab = t; draw(); }), h('div.end', UI.costRow(P.res)));
            let body;
            if (tab === 'buy') body = [hero ? h('div.row.small', {style: 'margin:8px 0'}, 'Park them', UI.tab([[false, 'with ' + X.first(hero.id)], [true, 'in the yard']], toYard, v => { toYard = v; draw(); })) : h('p.small.mute', {style: 'margin:8px 0'}, 'No driver here, so they’ll wait in the yard.'),
                h('div.col', lots.map(b => {
                    const u = B[b].unit, x = U[u], have = Math.floor(q.stock[u] || 0), most = R.most(S, q, u), c = R.unitCost(S, q, u), fits = R.fits(army, u), n = Math.max(most ? 1 : 0, Math.min(most, qty[u] === undefined ? most : qty[u])), g = R.growth(S, q, u);
                    return h('div.lot', {style: focus === u ? 'box-shadow:0 0 0 2px var(--gold)' : ''}, h('button', {style: 'background:none;border:0;padding:0', tip: UI.unitTip(u), onclick: () => UI.unitInfo(u, 0, {l: P.livery})}, UI.truck(u, P.livery)), h('div', h('b.gold', x.many), h('div.small', have + ' for sale, ' + (Math.round(g * 10) / 10) + ' more each month'), h('div.small.mute', R.costText(c) + ' each · ' + x.pal + (x.pal === 1 ? ' pallet' : ' pallets') + ' · pressure ' + x.lo + '–' + x.hi), !fits ? h('div.small.bad', 'No empty space for them') : null),
                        h('div.step', h('button.btn', {disabled: n < 2, 'aria-label': 'Fewer', onclick: () => { qty[u] = n - 1; draw(); }}, '−'), h('output', n), h('button.btn', {disabled: n >= most, 'aria-label': 'More', onclick: () => { qty[u] = n + 1; draw(); }}, '+'), h('button.btn', {disabled: n >= most, onclick: () => { qty[u] = most; draw(); }}, 'All'), h('button.btn.main', {disabled: !n || !fits, style: 'min-width:92px', onclick: () => { if (R.buy(S, q, u, n, army)) { snd('cash'); delete qty[u]; focus = null; R.dirty(S); draw(); FL.Game.refresh(true); } else snd('no'); }}, n ? 'Buy, ' + R.money(c.cash * n) : 'Buy')));
                }), lots.length < D.LOTS.length ? h('p.small.mute', 'Build more lots to sell bigger trucks.') : null)];
            else {
                const list = [[q.army, 'In the yard']].concat(hero ? [[hero.army, R.s(X.first(hero.id)) + ' convoy']] : []).flatMap(a => a[0].map((x, i) => x && U[x.u].next ? {a: a[0], i, x, w: a[1]} : null)).filter(Boolean);
                body = [h('p.small.mute', {style: 'margin:8px 0'}, q.built.shop2 ? 'The heavy workshop can fit out anything.' : q.built.shop1 ? 'The workshop can fit out utes, vans and rigids. Bigger trucks need the heavy workshop.' : 'Build a workshop to turn trucks into better trucks.'), h('div.col', list.length ? list.map(z => { const n = U[z.x.u].next, c = R.fitCost(z.x.u, z.x.n), ok = R.canFit(q, z.x.u) && R.can(P, c); return h('div.lot', h('div.row', {style: 'gap:2px'}, UI.truck(n, P.livery)), h('div', h('b.gold', R.exact(z.x.n, z.x.u) + ' to ' + U[n].many), h('div.small.mute', z.w + ' · ' + R.costText(c)), h('div.small', U[n].text)), h('button.btn.main', {disabled: !ok, tip: ok ? null : R.canFit(q, z.x.u) ? 'Can’t afford it.' : 'Needs a bigger workshop.', onclick: () => { if (R.fit(S, q, z.a, z.i)) { snd('build'); draw(); FL.Game.refresh(true); } }}, 'Fit out')); }) : h('p.lead', 'Nothing here to fit out.'))];
            }
            dlg.set([T].concat(body));
        };
        draw();
        return dlg.done;
    };

    /* ---------------------------------------------------------------- the dock. Resolves with a trip to plan, if they ask for one */
    Dp.dock = function (q, hero, after) {
        const S = G.S, dlg = UI.open({title: 'Freight at ' + R.nameOf(q), sub: hero ? X.first(hero.id) + ' is loading' : '', cls: 'full', x: true, onclose: () => { if (after) after(); }});
        const draw = function () {
            const cap = hero ? R.capacity(S, hero) : null, on = hero ? R.loadedOn(hero) : null, mp = hero ? R.maxMp(S, hero) : 3000, wk = c => Math.max(0.1, Math.round(W.dist(q.id, c.to) / mp * 10) / 10), best = hero ? R.bestLoad(S, hero, q) : null;
            const left = q.freight.slice().sort((a, b) => (b.gov || 0) - (a.gov || 0) || b.pay / W.dist(q.id, b.to) - a.pay / W.dist(q.id, a.to)).map(c => { const ok = hero ? R.canLoad(S, hero, c, q) : {ok: false, why: ''}, k = D.KINDS[c.kind]; return h('button.docket', {disabled: !ok.ok, style: 'margin-bottom:5px', onclick: () => { if (R.loadUp(S, hero, q, c)) { snd('door'); draw(); } }}, h('div.row', h('b.grow', c.n + ' pallets of ' + D.GOODS[c.g].name), h('b.num', R.money(hero ? R.payFor(S, hero, c) : c.pay))), h('div.small', 'To ', h('b', R.info(c.to).name), ' · ' + wk(c) + (wk(c) === 1 ? ' week' : ' weeks') + (S.places[c.to].owner === 0 ? ' · yours' : '')), h('div.small.mute', (c.gov ? 'Government contract, ' + c.gov + ' favours · ' : c.client ? c.client + ' · ' : '') + (c.kind === 'dry' ? '' : k.name + ', ' + k.note + ' · ') + 'here until week ' + c.by), !ok.ok && ok.why ? h('div.small.bad', ok.why) : null); });
            const right = hero ? hero.cargo.map(c => X.cargoLine(S, hero, c, h('button.link.small', {style: 'color:#6b430b', onclick: () => { if (R.unload(S, hero, q, c)) { snd('door'); draw(); } }}, 'Unload'))) : [];
            dlg.set(h('div', {style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:16px'}, h('div', h('div.head', {style: 'margin-bottom:5px'}, 'On the dock'), left.length ? left : h('p.mute', q.strike >= S.week ? 'Everyone’s on strike.' : 'Nothing waiting. More on Monday.')),
                h('div', hero ? [h('div.row', {style: 'margin-bottom:6px'}, UI.portrait(hero.id, UI.smallK()), h('div.grow', h('b.gold', 'On the truck'), h('div.meter', h('i', {cls: on.all >= cap.all ? 'mid' : '', style: 'width:' + Math.min(100, on.all / Math.max(1, cap.all) * 100) + '%'})), h('div.small', on.all + ' of ' + cap.all + ' pallets' + (cap.cold ? ', ' + on.cold + ' of ' + cap.cold + ' cold' : '')))), right.length ? right : h('p.mute', 'Empty. It rattles.')] : h('p.lead', 'Park a driver here and they can load up.'))));
            const to = hero ? [...new Set(hero.cargo.map(c => c.to))].filter(x => x !== q.id).sort((a, b) => W.dist(q.id, a) - W.dist(q.id, b)).slice(0, 2) : [];
            dlg.foot([hero ? {label: 'Best load', icon: 'pallet', note: best ? best.take.length + (best.take.length === 1 ? ' load, ' : ' loads, ') + R.money(best.pay) + ' via ' + R.info(best.to).name : 'Nothing fits', off: !best, go: () => { best.take.forEach(c => R.loadUp(S, hero, q, c)); snd('door'); draw(); }} : null].concat(to.map((id, i) => ({label: 'Set off for ' + R.info(id).name, main: i === 0, go: w => w.close({id: hero.id, t: W.byId[id].t})})), [{label: 'Done', main: !to.length}]));
        };
        draw(); FL.Game.tip(1);
        return dlg.done;
    };

    /* ---------------------------------------------------------------- people */
    Dp.people = function (q, after) {
        const S = G.S, P = me(), dlg = UI.open({title: 'The crib room', sub: P.drivers.length + ' of ' + R.maxDrivers(S, 0) + ' drivers', cls: 'wide', x: true, buttons: [{label: 'Done', main: true}]});
        const card = (id, wait) => { const d = D.DRIVERS[id], x = S.heroes[id], lvl = x ? x.lvl : d.lvl + (q.built.special && D.CITIES[q.id].special.fx.fifo ? 1 : 0), c = R.canHire(S, 0, id, q), cost = R.hireCost(S, id, q), sk = x ? x.skills : Object.keys(d.skills).map(s => ({s, r: d.skills[s]})), tr = x ? x.traits : d.traits;
            return h('div.plate.row', {style: 'gap:12px;align-items:flex-start;margin-bottom:8px'}, UI.portrait(id), h('div.col.grow', {style: 'gap:4px'}, h('div', h('b.gold', d.name), ' ', h('i.mute', d.nick === d.name ? '' : '“' + d.nick + '”')), h('div.small', D.CLASSES[d.cls].name + ', level ' + lvl + (d.rare ? '. Doesn’t come up often.' : '')), h('i.small', d.bio), h('div.small', h('b', 'Known for '), X.specText(id) + '.'), h('div.row.wrap', {style: 'gap:5px'}, sk.map(s => h('span.tag2', {tip: '<b>' + D.SKILLS[s.s].name + '</b>, ' + D.RANKS3[s.r] + '<br>' + UI.skillText(s.s, s.r)}, D.SKILLS[s.s].name))), X.traits(tr), h('div.row', {style: 'margin-top:3px'}, h('button.btn.main', {disabled: !c.ok || wait > 0, onclick: () => { const y = R.hire(S, 0, id, q); if (y) { snd('hire'); G.sel = y.id; dlg.close(); FL.Map.sync(); FL.Game.note(d.name + ' has started. They’ve already changed the radio station.', 'good'); after(y); } }}, 'Hire, ' + R.costText(cost)), wait > 0 ? h('span.small.mute', 'Still lying down. Back in ' + UI.wks(wait) + '.') : !c.ok ? h('span.small.bad', c.why + '.') : null))); };
        const bench = P.bench.map(b => card(b.id, Math.max(0, (R.fx(S, 0).rescue ? 1 : 2) - (S.week - b.w))));
        dlg.set(q.built.crib ? [P.hires.map(id => card(id, 0)), bench.length ? h('div.head', {style: 'margin:4px 0'}, 'On the couch') : null, bench, h('p.small.mute', 'New faces turn up at the start of each month. Each depot lets you manage one more driver.')].flat() : [h('p.lead', 'There’s nowhere for anyone to sit. Build a crib room first.')]);
        return dlg.done;
    };

    /* ---------------------------------------------------------------- business */
    Dp.business = function (q, after) {
        const S = G.S, dlg = UI.open({title: 'Business in ' + R.nameOf(q), cls: 'wide', x: true, buttons: [{label: 'Done', main: true}], onclose: () => after()});
        const draw = function () {
            const P = me(), d = R.drift(S, q), ex = R.exclCost(S, q), on = q.excl >= S.week, pump = R.pump(S, 0), part = q.built.shop1 ? 140 : 180;
            const trade = (res, price, sell, label) => h('div.row', {style: 'margin-top:5px'}, UI.icon(res, {w: 26, h: 24, k: UI.smallK()}), h('span.grow', label + ': ' + R.money(price) + ' each'), h('button.btn.sm', {disabled: P.res.cash < price, onclick: async () => { const max = Math.min(99, Math.floor(P.res.cash / price)), n = await UI.howMany('Buy ' + res, max, Math.min(10, max), {note: k => R.money(k * price)}); if (n) { P.res.cash -= n * price; P.res[res] += n; snd('cash'); draw(); FL.Game.refresh(true); } }}, 'Buy'), h('button.btn.sm', {disabled: P.res[res] < 1, onclick: async () => { const max = Math.floor(P.res[res]), n = await UI.howMany('Sell ' + res, max, Math.min(5, max), {note: k => R.money(k * sell)}); if (n) { P.res.cash += n * sell; P.res[res] -= n; snd('cash'); draw(); FL.Game.refresh(true); } }}, 'Sell'));
            dlg.set(h('div', {style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:18px'},
                h('div', h('div.head', 'Prices'), h('div', {style: 'margin:5px 0'}, UI.tab(R.PRICES.map((p, i) => [i, p[0]]), q.price, i => { q.price = i; R.dirty(S); draw(); })), h('p.small', R.PRICES[q.price][1]), h('p', {style: 'margin-top:6px'}, 'Brings in ', h('b.good', R.money(R.cityIncome(S, q))), ' a week.'),
                    h('div.head', {style: 'margin-top:12px'}, 'Exclusive contract'), h('p.small', on ? 'Locked in until the end of week ' + q.excl + '. Nobody can undercut you or buy you out.' : 'Ten weeks when nobody can undercut you or buy you out here. It also pays 20% better.'), on ? null : h('button.btn', {style: 'margin-top:5px', disabled: !R.can(P, ex), onclick: () => { if (R.exclusive(S, q)) { snd('took'); draw(); FL.Game.refresh(true); } }}, 'Sign one, ' + R.costText(ex)),
                    h('div.head', {style: 'margin-top:12px'}, 'Trev’s counter'), trade('fuel', Math.round(pump), Math.round(pump * 0.6), 'Diesel'), trade('parts', part, 60, 'Parts')),
                h('div', h('div.head', 'Customers'), h('div.row', {style: 'margin:5px 0'}, h('div.grow', X.loyalBar(q.loyal)), h('b', Math.round(q.loyal))), h('p.small.mute', 'Loyal customers pay better. At nothing, they go to whoever’s undercutting you.'), h('table', {style: 'margin-top:4px'}, d.held ? h('tr', h('td', 'Exclusive contract: nothing moves')) : d.why.map(w => h('tr', h('td', w[1]), h('td.r.num', {cls: w[0] < 0 ? 'bad' : 'good'}, UI.sign(w[0])))), d.held ? null : h('tr', h('td', h('b', 'Next week')), h('td.r.num', h('b', {cls: d.n < 0 ? 'bad' : 'good'}, UI.sign(Math.round(d.n * 10) / 10))))),
                    h('div.head', {style: 'margin-top:12px'}, 'Within undercutting distance'), (() => { const l = Object.values(S.places).filter(o => o.owner > 0 && W.dist(q.id, o.id) <= R.WAR_RANGE && !R.truced(S, 0, o.owner)).sort((a, b) => a.loyal - b.loyal).slice(0, 6); return l.length ? h('table', l.map(o => { const w = R.canWar(S, 0, o.id); return h('tr', h('td', UI.dot(S.players[o.owner].livery), R.nameOf(o), h('span.small.mute', ' loyalty ' + Math.round(o.loyal))), h('td.r', h('button.btn.sm', {cls: w.on ? 'on' : '', disabled: !w.ok && !w.on, tip: w.on ? 'You’re undercutting them. Tap to stop.' : w.ok ? R.money(R.warCost(S, o.id)) + ' a week.' : w.why + '.', onclick: () => { R.war(S, 0, o.id); snd('door'); draw(); FL.Game.refresh(true); }}, w.on ? 'Stop' : 'Undercut'))); })) : h('p.small.mute', 'Nobody worth annoying nearby.'); })())));
        };
        draw();
        return dlg.done;
    };
})();
