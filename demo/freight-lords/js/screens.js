/* Most of the paperwork: drivers, levels, places, rivals, books, the atlas, results and Monday mornings. */
(function () {
    'use strict';
    const FL = window.FL, D = FL.D, W = FL.W, R = FL.R, UI = FL.UI, Art = FL.Art, U = D.UNITS, h = UI.h, X = FL.X = {}, G = FL.G = {S: null, sel: null}, M = FL.M;
    const snd = id => FL.Snd.play(id), name = id => D.DRIVERS[id].name, first = id => { const n = D.DRIVERS[id].name; return /^(The|Big|Old|Unit|Oversize|Nan) ?/.test(n) ? n : n.split(' ')[0]; };
    X.first = first;
    const SLOT = {hat: 'Head', top: 'Shirt', boots: 'Feet', mug: 'Cup holder', dash1: 'Dash', dash2: 'Dash', cab1: 'Cab', cab2: 'Cab', front: 'Front'}, SHORT = {hat: 'Head', top: 'Shirt', boots: 'Feet', mug: 'Cup holder', dash: 'Dash', cab: 'Cab', front: 'Front'};
    const years = l => { const y = R.years(l); return y === 1 ? 'a year in the chair' : y + ' years in the chair'; };
    const bar = (v, max, cls) => h('div.meter', h('i', {cls: cls || '', style: 'width:' + Math.max(0, Math.min(100, v / max * 100)) + '%'}));
    const loyalCls = n => n < 35 ? 'low' : n < 65 ? 'mid' : '';
    X.loyalBar = n => bar(n, 100, loyalCls(n));

    /* ================================================================ drivers */
    X.specText = function (id) { const s = D.DRIVERS[id].spec; if (s.unit) return U[s.unit].many + ': faster, and better at everything'; if (s.skill) return D.SKILLS[s.skill].name + ': gets better every level'; if (s.trick) return D.TRICKS[s.trick].name + ': much stronger'; return 'Brings in ' + R.money(s.cash) + ' a week'; };
    X.traits = l => h('div.row.wrap', {style: 'gap:5px'}, l.map(t => h('span.tag2', {tip: '<b>' + D.TRAITS[t].name + '</b><br>' + D.TRAITS[t].text}, D.TRAITS[t].name)));
    X.prims = (S, q) => { const e = R.eff(S, q); return h('div.prims', ['hustle', 'grit', 'charm', 'stamina'].map(k => h('div.prim', {tip: '<b>' + D.PRIMS[k][0] + '</b><br>' + D.PRIMS[k][1] + (e[k] !== q.prim[k] ? '<br>' + q.prim[k] + ' of their own, ' + UI.sign(e[k] - q.prim[k]) + ' from gear, traits and company.' : '')}, UI.icon(k, {w: 28, h: 26}), h('b', e[k]), h('span', D.PRIMS[k][0])))); };
    X.mood = function (S, q) {
        const e = R.eff(S, q);
        return h('div.row.wrap', {style: 'gap:4px 12px'}, h('span.row', {style: 'gap:3px', tip: '<b>Morale ' + UI.sign(e.morale) + '</b><br>' + (e.flat ? 'Automated. It doesn’t move.' : 'Above zero, a stack sometimes gets a second go. Below, it sometimes just sits there.')}, UI.icon('morale', {w: 26, h: 20, k: UI.smallK()}), h('span', {cls: e.morale > 0 ? 'good' : e.morale < 0 ? 'bad' : ''}, UI.moraleWord(e.morale))),
            h('span.row', {style: 'gap:3px', tip: '<b>Luck ' + UI.sign(e.luck) + '</b><br>Above zero, now and then pressure doubles. Below, now and then it halves.'}, UI.icon('luck', {w: 26, h: 20, k: UI.smallK()}), h('span', {cls: e.luck > 0 ? 'good' : e.luck < 0 ? 'bad' : ''}, 'Luck ' + (e.luck ? UI.sign(e.luck) : 0))));
    };
    X.cargoLine = function (S, q, c, extra) {
        const g = c.pax ? null : D.GOODS[c.g], late = !c.pax && S.week > c.due, wk = c.pax ? 0 : Math.max(0, W.dist(R.placeAt(S, q.t) ? R.placeAt(S, q.t).id : c.from, c.to) / R.maxMp(S, q));
        return h('div.docket.small', {style: 'margin-bottom:4px'}, h('div.row', h('b.grow', c.pax ? 'A hitchhiker' : c.n + ' pallets of ' + g.name), h('span', 'to ', h('b', R.info(c.to).name)), extra), c.pax ? h('span.mute', 'Pays in experience and a favour. Talks.') : h('div.mute', R.money(R.payFor(S, q, c)) + (c.gov ? ' and ' + c.gov + ' favours' : '') + ' · ' + (late ? 'late: half price' : 'due week ' + c.due) + (c.kind !== 'dry' ? ' · ' + D.KINDS[c.kind].name.toLowerCase() + (c.kind === 'fragile' && c.cond < 1 ? ', ' + Math.round(c.cond * 100) + '% intact' : '') : '') + (wk > 0.05 && !late ? ' · about ' + (Math.round(wk * 10) / 10) + (Math.round(wk * 10) === 10 ? ' week away' : ' weeks away') : '')));
    };

    X.driver = function (id) {
        const S = G.S, q = S.heroes[id], d = D.DRIVERS[id], mine = q.owner === 0;
        if (!mine) return X.stranger(q);
        G.sel = id;
        const dlg = UI.open({title: d.name, sub: d.nick === d.name ? '' : '“' + d.nick + '”', cls: 'full', x: true, onclose: () => FL.Game.refresh(), onkey: e => { if (e.key === 'Tab' || e.key === 'n') { next(1); return true; } }});
        const next = k => { const l = S.players[0].drivers, i = l.indexOf(id); if (l.length > 1) { dlg.close(); X.driver(l[(i + k + l.length) % l.length]); } };
        const draw = function () {
            const e = R.eff(S, q), cap = R.capacity(S, q, e), on = R.loadedOn(q), mp = R.maxMp(S, q, e), nx = R.xpFor(q.lvl + 1), pv = R.xpFor(q.lvl);
            const gearBox = (s, g) => h('button.gslot', {cls: g ? 'full' : '', 'aria-label': SLOT[s] + ': ' + (g ? D.GEAR[g].name : 'empty'), tip: g ? () => UI.gearTip(g) + '<br><span style="color:#7a6746">Tap to take off.</span>' : SLOT[s] + ': nothing yet', onclick: () => { if (g) { R.takeOff(q, s); R.dirty(S); snd('door'); draw(); } }}, g ? UI.icon(M.iconOf.gear(g), {w: 34, h: 32}) : null, h('label', SLOT[s]));
            const A = UI.armies([{army: q.army, l: S.players[0].livery, keep: true}], () => { R.dirty(S); R.trimLoad(S, q).forEach(c => FL.Game.note('No room left for the ' + D.GOODS[c.g].name + '. It’s been left behind.')); setTimeout(draw, 0); });
            const sets = D.SETS.filter(s => s.parts.some(p => R.wearing(q).includes(p)));
            dlg.set(h('div.sheet',
                h('div.col',
                    h('div.row', {style: 'align-items:flex-start;gap:12px'}, UI.portrait(id, Art.scale() + 1), h('div.col.grow', {style: 'gap:5px'}, h('div', h('b.gold', D.CLASSES[q.cls].name + ', level ' + q.lvl), h('div.small', UI.cap(years(q.lvl)))), h('div', {tip: R.money(q.xp).slice(1) + ' experience. ' + R.money(Math.max(0, nx - q.xp)).slice(1) + ' to go.'}, h('div.xp', h('i', {style: 'width:' + Math.min(100, (q.xp - pv) / (nx - pv) * 100) + '%'}))), X.mood(S, q))),
                    h('p.small.mute', h('i', d.bio)), X.prims(S, q),
                    h('div.small', h('b.gold', 'Known for '), X.specText(id) + '.'), X.traits(q.traits),
                    h('div.plate.small', UI.line('Left this week', Math.max(0, Math.round(q.mp / 100)) + ' of ' + Math.round(mp / 100) + ' tiles'), UI.line('Coffee', q.mana + ' of ' + e.max), UI.line('Pallets', on.all + ' of ' + cap.all + (cap.cold ? ' (' + on.cold + ' of ' + cap.cold + ' cold)' : '')), UI.line('Fuel', (R.burn(S, q, e) * 10).toFixed(1) + ' per ten tiles'), UI.line('Wages', R.money(R.wage(S, q)) + ' a week'), UI.line('Deliveries', q.runs), UI.line('Showdowns won', q.beat), UI.line('On the clock', Math.round(q.km).toLocaleString('en-AU') + ' km'))),
                h('div.col',
                    h('div.skills', q.skills.map(s => UI.skillChip(s.s, s.r)), Array.from({length: Math.max(0, D.SKILL_MAX - q.skills.length)}, (_, i) => i < 2 ? h('div.skill.mute', {style: 'opacity:.5;justify-content:center'}, 'Room for more') : null)),
                    h('div.head', 'Convoy'), A.rows[0], A.tools,
                    h('div.head', 'Gear'), h('div.gear', Object.keys(SLOT).map(s => gearBox(s, q.gear[s]))),
                    q.bag.length ? h('div', h('div.small.mute', 'In the bag. Tap to wear.'), h('div.gear', q.bag.map(g => h('button.gslot.full', {tip: () => UI.gearTip(g), 'aria-label': D.GEAR[g].name, onclick: () => { R.wear(q, g); R.dirty(S); snd('door'); draw(); }}, UI.icon(M.iconOf.gear(g), {w: 34, h: 32}), h('label', SHORT[D.GEAR[g].slot]))))) : null,
                    sets.map(s => h('div.small.mute', s.name + ': ' + s.parts.filter(p => R.wearing(q).includes(p)).length + ' of ' + s.parts.length + '. ' + s.text)),
                    q.cargo.length ? h('div', h('div.head', 'On the truck'), q.cargo.map(c => X.cargoLine(S, q, c))) : null)));
            const cl = R.clue(S, 0), clue = cl && Math.hypot(q.t % W.w - cl.x, ((q.t / W.w) | 0) - cl.y) <= cl.r + 1.5;
            dlg.foot([{label: 'Tricks', icon: 'app', go: () => X.tricks(q, () => draw())}, clue ? {label: 'Dig here', icon: 'spade', off: q.mp < 900, go: () => { dlg.close(); FL.Game.dig(q); }} : null, S.players[0].drivers.length > 1 ? {label: 'Next driver', go: () => next(1)} : null, S.players[0].drivers.length > 1 ? {label: 'Let them go', cls: 'quiet', go: async () => { if (await UI.ask('Let ' + first(id) + ' go?', 'They’ll take the trucks, the freight and their mug. Somebody else might hire them.', [{label: 'Let them go', v: 1}, {label: 'Keep them', main: true}], {x: true})) { dlg.close(); R.sendHome(S, q, true); G.sel = S.players[0].drivers[0] || null; FL.Game.refresh(); } }} : null, {label: 'Done', main: true}]);
        };
        draw();
        return dlg.done;
    };
    /* Somebody else's driver. */
    X.stranger = function (q) {
        const S = G.S, P = S.players[q.owner], me = G.sel && S.heroes[G.sel], d = D.DRIVERS[q.id];
        return UI.open({title: d.name, sub: P ? P.name : '', x: true, clear: true, body: [h('div.row', {style: 'gap:12px;align-items:flex-start'}, UI.portrait(q.id), h('div.col.grow', {style: 'gap:4px'}, h('b', D.CLASSES[q.cls].name + ', level ' + q.lvl), h('span.small.mute', UI.cap(years(q.lvl))), h('i.small', d.bio))), h('div', {style: 'margin-top:8px'}, UI.convoy(q.army, P ? P.livery : 'none')), me && P && !R.truced(S, 0, q.owner) ? h('p', {style: 'margin-top:8px'}, 'Against ' + first(me.id) + ': ', h('b', UI.strength(R.heroPower(S, me), R.heroPower(S, q))), '.') : P && R.truced(S, 0, q.owner) ? h('p.good', {style: 'margin-top:8px'}, 'Truce until the end of week ' + S.players[0].truce[q.owner] + '.') : null]}).done;
    };

    X.levelUp = async function (q) {
        const S = G.S;
        while (q.pend.length && q.owner === 0) {
            const p = q.pend[0], opts = p.opts.filter(s => R.skill(q, s) < 3 && (R.skill(q, s) || q.skills.length < D.SKILL_MAX));
            snd('level');
            const v = await UI.open({title: first(q.id) + ' is now level ' + p.lvl, cls: 'mid', body: [h('div.row', {style: 'gap:14px'}, UI.portrait(q.id), h('div.col', h('p.lead', 'That’s ' + years(p.lvl) + '.'), h('div.row', UI.icon(p.prim), h('b.good.num', '+1 ' + D.PRIMS[p.prim][0]), h('span.small.mute', D.PRIMS[p.prim][1])))), opts.length ? h('p', {style: 'margin:10px 0 6px'}, opts.length > 1 ? 'What did they pick up along the way?' : 'They also picked something up along the way.') : null],
                buttons: opts.length ? null : [{label: 'Good', main: true}], nofocus: true, onkey: e => { const i = +e.key - 1; if (opts[i]) { UI.stack[UI.stack.length - 1].close(opts[i]); return true; } }});
            const dlg = UI.stack[UI.stack.length - 1];
            if (opts.length) dlg.body.append(h('div', {style: 'display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))'}, opts.map(s => { const r = R.skill(q, s) + 1; return h('button.trick', {style: 'padding:10px', onclick: () => { snd('click'); dlg.close(s); }}, UI.icon(M.iconOf.skill(s), {w: 34, h: 34}), h('div', h('b', D.SKILLS[s].name), h('div.gold.small', r > 1 ? D.RANKS3[r - 1] + ' to ' + D.RANKS3[r] : D.RANKS3[1]), h('div.small', UI.skillText(s, r)))); })));
            const pick = await v.done;
            if (pick) R.learn(S, q, pick);
            q.pend.shift();
            R.dirty(S);
        }
    };

    /* Two of your own drivers pull up window to window. */
    X.meet = function (a, b) {
        const S = G.S, l = S.players[0].livery, dlg = UI.open({title: 'Window to window', sub: first(a.id) + ' and ' + first(b.id), cls: 'wide', x: true, buttons: [{label: 'Done', main: true}], onclose: () => { [a, b].forEach(q => R.trimLoad(S, q)); R.dirty(S); FL.Game.refresh(); }});
        const passGear = (from, to, g, slot) => { if (slot) R.takeOff(from, slot); from.bag.splice(from.bag.indexOf(g), 1); R.give(S, to, g); R.dirty(S); snd('door'); draw(); };
        const passLoad = (from, to, c) => { if (!c.pax && !R.canLoad(S, to, c).ok) { FL.Game.note(R.canLoad(S, to, c).why + '.'); snd('no'); return; } from.cargo.splice(from.cargo.indexOf(c), 1); to.cargo.push(c); snd('door'); draw(); };
        if (R.eff(S, a).share || R.eff(S, b).share) { const k = a.id + b.id; if (!S.flags['met' + k]) { S.flags['met' + k] = 1; [[a, b], [b, a]].forEach(q => { if (R.eff(S, q[0]).share) R.gain(S, q[1], 120 + q[0].lvl * 40); }); FL.Game.note('A good yarn was had. Somebody learned something.'); } }
        const draw = function () {
            const A = UI.armies([{army: a.army, l, keep: !R.placeAt(S, a.t)}, {army: b.army, l, keep: !R.placeAt(S, b.t)}], () => { R.dirty(S); setTimeout(draw, 0); });
            const side = (q, o, i) => h('div.col', {style: 'gap:6px'}, h('div.row', UI.portrait(q.id, UI.smallK()), h('div', h('b.gold', name(q.id)), h('div.small', 'Level ' + q.lvl + ' ' + D.CLASSES[q.cls].name.toLowerCase()), h('div.small.mute', R.loadedOn(q).all + ' of ' + R.capacity(S, q).all + ' pallets'))), A.rows[i], h('div.gear', {style: 'min-height:30px'}, Object.keys(q.gear).filter(s => q.gear[s]).map(s => [q.gear[s], s]).concat(q.bag.map(g => [g, null])).map(g => h('button.gslot.full', {style: 'min-height:46px;padding-bottom:2px', tip: () => UI.gearTip(g[0]) + '<br><span style="color:#7a6746">Tap to hand over.</span>', onclick: () => passGear(q, o, g[0], g[1])}, UI.icon(M.iconOf.gear(g[0]), {w: 30, h: 28})))), q.cargo.map(c => X.cargoLine(S, q, c, h('button.link.small', {style: 'color:#6b430b', onclick: () => passLoad(q, o, c)}, 'Hand over'))));
            dlg.set([h('div', {style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:16px'}, side(a, b, 0), side(b, a, 1)), h('hr'), A.tools]);
        };
        draw();
        return dlg.done;
    };

    /* What a driver can do from the cab. */
    X.tricks = function (q, after) {
        const S = G.S, e = R.eff(S, q), power = id => { const t = D.TRICKS[id]; return t.base ? Math.round((t.base + t.per * e.charm) * (1 + e.trick)) : 0; }, l = q.tricks.slice().sort((a, b) => (D.TRICKS[b].map ? 1 : 0) - (D.TRICKS[a].map ? 1 : 0) || D.TRICKS[a].lvl - D.TRICKS[b].lvl);
        const dlg = UI.open({title: R.s(first(q.id)) + ' tricks', sub: q.mana + ' of ' + e.max + ' coffee left', cls: 'mid', x: true, buttons: [{label: 'Done', main: true}], body: l.length ? [h('div.tricks', l.map(id => { const t = D.TRICKS[id], ok = t.map && q.mana >= t.cost && !(t.kind === 'km' && q.ran === S.week); return h('button.trick', {disabled: t.map && !ok, onclick: async () => { if (!t.map) { FL.Game.note('That one’s for showdowns.'); return; } const r = R.mapTrick(S, q, id); if (!r) { snd('no'); return; } snd('cast'); dlg.close(); UI.stack.slice().forEach(w => w.close()); FL.Map.sync(); FL.Game.note(id === 'run' ? 'Six more tiles this week.' : id === 'detour' ? 'Home, by a road that isn’t on the map.' : 'You can see a lot more of nothing.', 'good'); if (id === 'detour') FL.Map.centre(q.t); FL.Game.refresh(); if (after && UI.stack.length) after(); }}, UI.icon(M.iconOf.trick(id), {w: 32, h: 32}), h('div', h('b', t.name), h('span.small.mute', ' · ' + t.cost + ' coffee' + (t.map ? '' : ' · showdowns')), h('div.small', UI.trickText(id, power(id))))); }))] : [h('p.lead', first(q.id) + ' doesn’t know any tricks yet. A Training room at a depot teaches the basics, and truck stop noticeboards are worth a read.')]});
        return dlg.done;
    };

    /* ================================================================ towns and depots that aren't yours */
    X.guards = function (S, q) { const crew = R.crew(S, q), a = q.army.concat(crew), t = W.byId[q.id].t, dr = R.herosAt(S, t).filter(x => x.owner === q.owner), out = []; dr.forEach(x => out.push(h('div.row.small', UI.portrait(x.id, UI.smallK()), h('div', h('b', name(x.id)), ' is in the yard, level ' + x.lvl, UI.convoy(x.army, S.players[x.owner].livery))))); if (a.some(Boolean)) out.push(h('div', h('div.small.mute', q.owner < 0 ? 'Local carriers' : crew.length ? 'On the gate, yard crew included' : 'On the gate'), UI.convoy(a.filter(Boolean), q.owner >= 0 ? S.players[q.owner].livery : 'none'))); const g = R.guardGrit(S, q), dogs = R.dogs(q).dogs; if (g || dogs) out.push(h('div.small.mute', [g ? '+' + g + ' Grit' : null, dogs ? dogs === 1 ? 'a kelpie' : 'two kelpies' : null].filter(Boolean).join(' and ') + ' defending')); return out.length ? out : [h('p.small.mute', 'Nobody’s guarding it.')]; };
    X.place = function (q, hero) {
        const S = G.S, d = R.info(q.id), O = q.owner >= 0 ? S.players[q.owner] : null, truce = O && R.truced(S, 0, q.owner), P = S.players[0], B = [];
        const pic = Art.pic(q.city ? 'city' : 'town', {id: q.city ? q.id : d.art, l: q.city ? O ? O.livery : 'none' : 'none', s: q.city ? 1.2 : 1.9}, {w: 92, h: 82});
        const body = [h('div.row', {style: 'gap:12px;align-items:flex-start'}, h('div.plate', {style: 'padding:3px;background:linear-gradient(#7f9ba8,#8a9a5c 60%)'}, pic), h('div.col.grow', {style: 'gap:4px'}, h('b', {cls: O ? '' : 'mute'}, O ? [UI.dot(O.livery), O.name] : 'Nobody’s, yet'), h('i.small', d.line), h('span.small', q.city ? 'City, size ' + d.size + '. ' + d.special.name + ' possible.' : d.perk), O ? h('div.small', 'Loyalty ', h('b', Math.round(q.loyal)), q.excl >= S.week ? ', exclusive contract until week ' + q.excl : '') : null))];
        body.push(h('div', {style: 'margin-top:8px'}, X.guards(S, q)));
        if (O && truce) body.push(h('p.good', {style: 'margin-top:6px'}, 'Truce until the end of week ' + P.truce[q.owner] + '.'));
        if (hero) {
            const mine = hero.cargo.filter(c => c.to === q.id), def = FL.AI.foesAt(S, q), me = R.heroPower(S, hero);
            if (mine.length) B.push({label: 'Unload', icon: 'pallet', note: mine.length === 1 ? 'One delivery' : mine.length + ' deliveries', v: 'drop', main: true});
            if (!truce) B.push({label: O ? 'Take it' : 'Take them on', icon: 'fist', note: UI.strength(me, def), v: 'fight', main: !mine.length && def < me * 0.9});
        }
        if (!(O && truce && !hero)) { const c = R.canBuyout(S, 0, q, hero); if (c.why !== 'Send a driver') B.push({label: O ? 'Make an offer' : 'Buy them out', icon: 'cash', note: c.ok ? R.money(c.price) + (O ? ' and a favour' : '') : (c.why === 'Can’t afford it' ? R.money(c.price) + '. ' : '') + c.why, off: !c.ok, v: 'buy'}); }
        if (O && !truce) { const w = R.canWar(S, 0, q.id); B.push({label: w.on ? 'Stop undercutting' : 'Undercut', icon: 'undercut', note: w.on ? 'Costing you ' + R.money(R.warCost(S, q.id)) + ' a week' : w.ok ? R.money(R.warCost(S, q.id)) + ' a week, until they crack' : w.why, off: !w.ok && !w.on, v: 'war'}); }
        B.push({label: 'Leave it', v: null, cls: 'quiet'});
        return UI.open({title: R.nameOf(q), sub: q.city ? d.state : 'Town, ' + d.state, cls: 'choice', x: true, body, buttons: B}).done;
    };

    /* ================================================================ before and after a showdown */
    X.versus = function (B, o) {
        const S = G.S, side = (s, r) => { const x = B.sides[s], l = x.owner >= 0 ? S.players[x.owner].livery : 'none', mine = x.owner === 0; return h('div.col', {style: 'align-items:center;gap:6px;text-align:center'}, x.hero ? UI.portrait(x.hero) : B.meta.place && !B.meta.obj ? h('div.plate', {style: 'padding:2px'}, Art.pic(W.byId[B.meta.place].city ? 'city' : 'town', {id: W.byId[B.meta.place].city ? B.meta.place : D.TOWNS[B.meta.place].art, l: W.byId[B.meta.place].city ? l : 'none'}, {w: 70, h: 64})) : h('div.plate', {style: 'padding:10px 6px'}, UI.truck(x.army.find(Boolean).u, 'none')), h('b.gold', x.name), h('span.small.mute', x.hero ? 'Level ' + S.heroes[x.hero].lvl + (x.owner >= 0 ? ', ' + S.players[x.owner].name : '') : x.owner >= 0 ? S.players[x.owner].name : ''), UI.convoy(x.army, l, mine), x.guard ? h('span.small.mute', '+' + x.guard + ' Grit from the gate') : null); };
        return UI.open({title: o.title, sub: o.sub, cls: 'mid', body: [o.text ? h('p.lead.center', {style: 'margin-bottom:8px'}, o.text) : null, h('div.versus', side(0), h('div.vs', 'v'), side(1)), o.odds ? h('p.center', {style: 'margin-top:10px'}, h('b', o.odds + '.')) : null], buttons: o.buttons}).done;
    };
    X.result = function (B, res, me) {
        const S = G.S, won = B.win === me, list = (t, l) => l.length ? h('div', h('div.small.mute', t), h('div.mini-army', l.map(q => h('span', {tip: UI.unitTip(q.u, q.n)}, UI.truck(q.u, 'none', {w: 50, h: 34, k: UI.smallK()}), q.n)))) : null, mine = res.lost[me], theirs = res.lost[1 - me], hero = me === 0 ? B.meta.a : B.meta.hero;
        snd(won ? 'win' : 'lose');
        const line = won ? ['They’ve all remembered they left something on at home.', 'You won. Everyone’s very polite about it.', 'They’ve gone for a lie-down. You haven’t.', 'That’s that, then.'] : hero ? [first(hero) + ' has gone home for a lie-down. They’ll be back in a couple of weeks, for a fee.', first(hero) + ' doesn’t want to talk about it.'] : ['The yard’s empty. So is the biscuit tin.'];
        return UI.open({title: won ? 'You won' : 'You lost', cls: 'mid', body: [h('p.lead', line[Math.floor(Math.random() * line.length)]), h('div.col', {style: 'margin-top:8px'}, won && res.xp ? h('div', h('b.good', '+' + res.xp + ' experience')) : null, list('Lost their nerve on your side', mine), won ? list('Changed their minds and came back', res.back) : null, list('Lost their nerve on the other side', theirs), won && res.cargo ? h('div', h('b.good', res.cargo === 1 ? 'You’ve got their freight, too.' : 'You’ve got ' + res.cargo + ' of their loads, too.')) : null, won && res.gear.length ? h('div', h('div.small.mute', 'Left behind in the car park'), h('div.gear', res.gear.map(g => h('div.gslot.full', {tip: UI.gearTip(g)}, UI.icon(M.iconOf.gear(g), {w: 34, h: 32}), h('label', SHORT[D.GEAR[g].slot]))))) : null, !won && res.gear.length && hero ? h('div.bad', 'They’ve taken the gear as well.') : null)], buttons: [{label: won ? 'Good' : 'Fine', main: true}]}).done;
    };

    /* ================================================================ rivals */
    X.rivals = function () {
        const S = G.S, dlg = UI.open({title: 'The competition', cls: 'wide', x: true, buttons: [{label: 'Done', main: true}]});
        const draw = function () {
            const me = R.strength(S, 0);
            dlg.set(S.players.slice(1).map(P => {
                const r = D.RIVALS[P.id], sh = R.share(S, P.i), str = R.strength(S, P.i), rel = P.rel[0] || 0, tr = R.truced(S, 0, P.i), tc = R.truceCost(S, 0, P.i), to = R.canTakeover(S, 0, P.i), wars = Object.keys(P.wars).filter(k => S.places[k].owner === 0);
                return h('div.plate.row', {style: 'gap:12px;margin-bottom:8px;align-items:flex-start' + (P.alive ? '' : ';opacity:.5')}, UI.portrait(P.id), h('div.col.grow', {style: 'gap:3px'},
                    h('div', UI.dot(P.livery), h('b.gold', P.name), h('span.small.mute', '  ' + r.about)),
                    P.alive ? [h('div.small', Math.round(sh) + '% of the market · ' + (n => n + (n === 1 ? ' depot' : ' depots'))(R.cities(S, P.i).length) + ' · ' + (str < me * 0.6 ? 'smaller fleet than yours' : str < me * 1.3 ? 'about your size' : str < me * 2.2 ? 'bigger fleet than yours' : 'much bigger fleet than yours')), h('div.small', tr ? h('span.good', 'Truce until the end of week ' + S.players[0].truce[P.i]) : rel < -60 ? h('span.bad', 'Furious with you') : rel < -20 ? h('span.bad', 'Cross with you') : 'Watching you', wars.length ? h('span.bad', ' · undercutting you in ' + wars.map(k => R.info(k).name).join(' and ')) : ''),
                        h('div.row.wrap', {style: 'margin-top:4px'}, h('button.btn.sm', {disabled: tr || S.players[0].res.favour < tc.favour || S.players[0].res.cash < tc.cash, tip: 'Eight weeks with no showdowns and no undercutting. They might say no; it costs you nothing if they do.', onclick: () => { if (S.flags['asked' + P.i] === S.week) { FL.Game.note('You asked this week. Try again on Monday.'); snd('no'); return; } if (R.likesTruce(S, 0, P.i)) { R.pay(S.players[0], tc); R.truce(S, 0, P.i); snd('good'); snd('took'); UI.say(P.name, '“' + r.truce[0] + '”'); } else { S.flags['asked' + P.i] = S.week; snd('no'); UI.say(P.name, '“' + r.no[S.week % r.no.length] + '”'); } R.dirty(S); draw(); FL.Game.refresh(); }}, 'Offer a truce (' + R.costText(tc) + ')'), h('button.btn.sm', {disabled: !to.ok, tip: to.ok ? 'Depots, trucks, drivers and the person in charge.' : to.why + '.', onclick: async () => { if (await UI.ask('Buy ' + P.name + '?', R.money(to.price) + ' and 3 favours for every depot, truck and driver they have. ' + r.lose[0], [{label: 'Sign here', v: 1, main: true}, {label: 'Not today'}], {x: true}) && R.takeover(S, 0, P.i)) { snd('win'); R.tell(S, 0, 'You’ve bought ' + P.name + '. The hats are in the post.', {icon: 'good', big: true}); draw(); FL.Map.sync(); FL.Game.refresh(); } }}, 'Buy the lot (' + R.money(to.price) + ')'))] : h('div.small', 'Out of business since week ' + P.out)));
            }));
        };
        draw();
        return dlg.done;
    };

    /* ================================================================ the books */
    X.chart = function (S, w, hh) {
        const n = S.stats.length, max = Math.max(20, ...S.stats.flat()) * 1.12, k = window.devicePixelRatio || 1, c = Art.canvas(w * k, hh * k), g = c.getContext('2d'), x = i => 34 + (w - 44) * (n > 1 ? i / (n - 1) : 0), y = v => hh - 22 - (hh - 34) * v / max;
        c.style.width = '100%'; c.style.height = 'auto'; g.scale(k, k); g.font = '12px Palatino,Georgia,serif'; g.fillStyle = '#c9ba97'; g.strokeStyle = 'rgba(236,198,101,.18)';
        const st = max > 60 ? 20 : 10;
        for (let v = 0; v < max; v += st) { g.beginPath(); g.moveTo(34, y(v) + 0.5); g.lineTo(w - 8, y(v) + 0.5); g.stroke(); g.textAlign = 'right'; g.fillText(v + '%', 30, y(v) + 4); }
        if (S.goal <= 100 && S.goal < max) { g.setLineDash([5, 4]); g.strokeStyle = '#ecc665'; g.beginPath(); g.moveTo(34, y(S.goal)); g.lineTo(w - 8, y(S.goal)); g.stroke(); g.setLineDash([]); }
        g.textAlign = 'center'; for (let i = 0; i < n; i += Math.max(4, Math.ceil(n / 48) * 4)) g.fillText('wk ' + (i + 1), Math.min(w - 20, x(i)), hh - 6);
        S.players.slice().reverse().forEach(P => { const L = UI.livery(P.livery); [['#120c06', 5], [L.id === 'white' ? '#fffaf0' : P.i ? L.l : L.l, P.i ? 2.4 : 3.4]].forEach(q => { g.strokeStyle = q[0]; g.lineWidth = q[1]; g.lineJoin = 'round'; g.beginPath(); S.stats.forEach((s, i) => { g[i ? 'lineTo' : 'moveTo'](x(i), y(s[P.i] || 0)); }); g.stroke(); }); });
        return c;
    };
    X.books = function (tab) {
        const S = G.S, dlg = UI.open({title: 'The books', sub: R.date(S), cls: 'wide', x: true, buttons: [{label: 'Done', main: true}]});
        const draw = function () {
            const P = S.players[0], b = R.books(S, 0), T = UI.tab([['money', 'Money'], ['depots', 'Depots'], ['drivers', 'Drivers'], ['market', 'Market']], tab, t => { tab = t; draw(); }), rows = (l, tot) => h('table', l.map(r => h('tr', h('td', r[0]), h('td.r.num', {cls: r[1] < 0 ? 'bad' : 'good'}, R.money(r[1])))), h('tr', h('td', h('b', 'Total')), h('td.r.num', h('b', {cls: tot < 0 ? 'bad' : 'good'}, R.money(tot)))));
            let body;
            if (tab === 'money') body = h('div', {style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:18px'}, h('div', h('div.head', 'Next Monday, before deliveries'), rows(b.rows, b.cash), h('p.small.mute', {style: 'margin-top:6px'}, 'Also ' + [b.fuel ? b.fuel + ' fuel' : null, b.parts ? b.parts + ' parts' : null, b.favour ? b.favour + (b.favour === 1 ? ' favour' : ' favours') : null].filter(Boolean).join(', ') + (b.fuel || b.parts || b.favour ? '.' : 'nothing else.')), P.res.cash < 0 ? h('p.bad', 'You’re overdrawn. Three weeks of this and the bank starts taking trucks.') : null), h('div', h('div.head', 'Last week'), P.last ? rows(P.last.rows, P.last.cash) : h('p.mute', 'Ask again on Monday.'), h('p.small.mute', {style: 'margin-top:6px'}, 'Diesel is ' + R.money(R.pump(S, 0)) + ' a unit today.')));
            else if (tab === 'depots') body = h('table', h('tr', h('th', 'Place'), h('th.r', 'A week'), h('th', 'Loyalty'), h('th.hidephone', 'Prices'), h('th.hidephone', '')), R.owned(S, 0).sort((a, c) => (c.city ? 1 : 0) - (a.city ? 1 : 0) || R.cityIncome(S, c) - R.cityIncome(S, a)).map(q => { const d = R.drift(S, q); return h('tr.click', {onclick: () => { dlg.close(); if (q.city) FL.Depot.open(q.id); else FL.Map.centre(W.byId[q.id].t); }}, h('td', h('b', R.nameOf(q)), q.city ? '' : h('div.small.mute', D.TOWNS[q.id].perk)), h('td.r.num', R.cityIncome(S, q) ? R.money(R.cityIncome(S, q)) : ''), h('td', {style: 'min-width:96px'}, X.loyalBar(q.loyal), h('span.small', {cls: d.n < 0 ? 'bad' : ''}, Math.round(q.loyal) + (d.held ? ', locked in' : d.n ? ', ' + (d.n > 0 ? 'climbing' : 'falling') : ''))), h('td.hidephone.small', q.city ? R.PRICES[q.price][0] : ''), h('td.hidephone.small.mute', q.strike >= S.week ? 'On strike' : q.city && q.builtWk !== S.week ? 'Could build' : '')); }));
            else if (tab === 'drivers') body = h('table', h('tr', h('th', 'Driver'), h('th.r', 'Level'), h('th.r', 'Tiles left'), h('th.r.hidephone', 'Wage'), h('th.r', 'Pallets'), h('th.hidephone', 'Where')), R.heroes(S, 0).map(q => h('tr.click', {onclick: () => { dlg.close(); X.driver(q.id); }}, h('td', h('div.row', UI.face(q.id, {k: 1, w: 40, h: 40, crop: true}), h('b', name(q.id)))), h('td.r', q.lvl), h('td.r.num', Math.round(q.mp / 100)), h('td.r.num.hidephone', R.money(R.wage(S, q))), h('td.r.num', R.loadedOn(q).all + '/' + R.capacity(S, q).all), h('td.hidephone.small', X.where(S, q.t)))));
            else body = [X.chart(S, 660, 230), h('div.row.wrap', {style: 'gap:4px 16px;margin-top:8px;justify-content:center'}, S.players.filter(q => q.alive).sort((a, c) => R.share(S, c.i) - R.share(S, a.i)).map(q => h('span', UI.dot(q.livery), q.i ? q.name : h('b', q.name), ' ', h('b.num', Math.round(R.share(S, q.i)) + '%')))), h('p.small.mute.center', {style: 'margin-top:8px'}, D.SCENARIOS[S.scen].goal + (P.hold ? ' You’ve held it for ' + UI.wks(P.hold) + ' so far.' : ''))];
            dlg.set([T, h('div', {style: 'margin-top:10px'}, body)]);
        };
        tab = tab || 'money'; draw();
        return dlg.done;
    };
    X.where = function (S, t) { const p = Object.values(S.places).map(q => W.byId[q.id]).sort((a, b) => W.near(a.t, t) - W.near(b.t, t))[0], d = W.near(p.t, t); if (d < 0.5) return p.name; const dx = t % W.w - p.x, dy = ((t / W.w) | 0) - p.y, ns = Math.abs(dy) > Math.abs(dx) * 0.4 ? dy > 0 ? 'south' : 'north' : '', ew = Math.abs(dx) > Math.abs(dy) * 0.4 ? dx > 0 ? 'east' : 'west' : ''; return (d < 4 ? 'Just ' : Math.round(d * 38.5 / 10) * 10 + ' km ') + ns + ew + ' of ' + p.name; };

    /* All the freight in the country, if you have the software. */
    X.freight = function () {
        const S = G.S, all = !!S.flags.co || R.cities(S, 0).some(q => q.built.cargo), q0 = G.sel && S.heroes[G.sel], l = [];
        Object.values(S.places).forEach(q => { if (!q.city) return; q.freight.forEach(c => { if (q.owner === 0 || c.gov || all && q.owner < 0) l.push([q, c]); }); });
        const cap = q0 ? R.capacity(S, q0) : null, val = x => { const c = x[1], d = W.dist(x[0].id, c.to) + (q0 ? W.near(q0.t, W.byId[x[0].id].t) * 110 : 0); return (q0 ? R.payFor(S, q0, c) : c.pay) / (d + 900); };
        l.sort((a, b) => (b[1].gov || 0) - (a[1].gov || 0) || val(b) - val(a));
        const dlg = UI.open({title: 'Freight board', sub: all ? 'Everything, everywhere' : 'Your depots and the Government', cls: 'wide', x: true, buttons: [{label: 'Done', main: true}], body: [all ? null : h('p.small.mute', {style: 'margin-bottom:8px'}, 'Build CargoOffice at a depot and this board shows every load in the country.'), l.length ? l.slice(0, 40).map(x => { const c = x[1], q = x[0], fits = q0 && c.n <= cap.all && (c.kind !== 'cold' || c.n <= cap.cold); return h('button.docket', {style: 'margin-bottom:5px', onclick: () => { dlg.close(); FL.Map.centre(W.byId[q.id].t); }}, h('div.row', h('b.grow', (c.gov ? 'Government contract: ' : '') + c.n + ' pallets of ' + D.GOODS[c.g].name), h('b.num', R.money(q0 ? R.payFor(S, q0, c) : c.pay) + (c.gov ? ' + ' + c.gov + ' favours' : ''))), h('div.small.mute', R.nameOf(q) + ' to ' + R.info(c.to).name + ' · ' + Math.round(W.dist(q.id, c.to) * 0.385).toLocaleString('en-AU') + ' km · ' + D.KINDS[c.kind].name + ' · here until week ' + c.by, q0 && !fits ? h('span.bad', ' · too big for ' + first(q0.id)) : '')); }) : h('p.lead', 'Nothing waiting. Enjoy it.')]});
        return dlg.done;
    };

    /* The whole atlas on the kitchen table. */
    X.atlas = function () {
        const S = G.S, w = Math.min(864, Math.floor((innerWidth - 60) * (devicePixelRatio || 1))), c = FL.Map.sheet(w, Math.round(w * 100 / 108)), g = c.getContext('2d'), k = w / 108, clue = R.clue(S, 0);
        Object.values(S.places).forEach(q => { const p = W.byId[q.id], x = (p.x + 0.5) * k, y = (p.y + 0.5) * k, r = q.city ? k * 0.75 : k * 0.45; g.fillStyle = q.owner >= 0 ? UI.livery(S.players[q.owner].livery).c : '#fbf3dc'; g.strokeStyle = '#20140a'; g.lineWidth = Math.max(1, k * 0.16); g.beginPath(); if (q.city) g.rect(x - r, y - r, r * 2, r * 2); else g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); if (q.city) { g.font = '700 ' + Math.max(10, k * 1.55) + 'px Palatino,Georgia,serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,248,226,.9)'; g.strokeText(p.name, x, y + k * 2.3); g.fillStyle = '#2a1809'; g.fillText(p.name, x, y + k * 2.3); } });
        if (clue) { g.strokeStyle = '#c22818'; g.lineWidth = k * 0.35; g.setLineDash([k, k * 0.7]); g.beginPath(); g.arc((clue.x + 0.5) * k, (clue.y + 0.5) * k, Math.max(k, (clue.r + 1) * k), 0, 7); g.stroke(); g.setLineDash([]); }
        c.style.cssText = 'width:100%;height:auto;max-height:calc(100vh - 190px);object-fit:contain;cursor:pointer';
        const dlg = UI.open({title: 'The atlas', cls: 'full', x: true, buttons: [{label: 'Done', main: true}], body: [c, h('p.small.center', {style: 'margin-top:6px'}, clue ? S.players[0].clues + ' of ' + W.big.filter(b => R.inPlay(S, b.t)).length + ' Big Things visited. The lost load of 1978 is somewhere in the red circle. Park a driver there and dig.' : S.lost && S.lost.found ? 'The lost load of 1978 has been found. Take the golden pallet to one of your depots.' : 'There’s a story about a road train that vanished in 1978. Big Things have plaques. Plaques have details.')]});
        c.onclick = e => { const r = c.getBoundingClientRect(), z = Math.min(r.width / c.width, r.height / c.height), x = (e.clientX - r.left - (r.width - c.width * z) / 2) / z / k, y = (e.clientY - r.top - (r.height - c.height * z) / 2) / z / k; dlg.close(); FL.Map.centre(Math.max(0, Math.min(99, y | 0)) * W.w + Math.max(0, Math.min(107, x | 0)), true); };
        return dlg.done;
    };

    /* ================================================================ Mondays */
    const NEWSICON = {flood: 'drop', fuel: 'fuel', sun: 'wind', gov: 'letter', bad: 'holes', good: 'trophy', rival: 'flag', war: 'undercut', clock: 'clock', star: 'eye', cash: 'cash', month: 'map'};
    X.monday = function (big) {
        const S = G.S, P = S.players[0], n = S.news, L = P.last;
        const item = q => h('div.row', {style: 'align-items:flex-start;margin:5px 0', cls: q.big ? '' : 'small'}, UI.icon(NEWSICON[q.icon] || 'letter', {w: 26, h: 24, k: UI.smallK()}), h('div.grow', q.big ? h('b', q.text) : q.text, q.t !== undefined && q.t >= 0 ? [' ', h('button.link.small', {style: 'color:#6b430b', onclick: () => { dlg.close(); FL.Map.centre(q.t); }}, 'Show me')] : null));
        const dlg = UI.open({title: 'The Monday Manifest', sub: 'Week ' + S.week, cls: 'mid', x: true, body: h('div.paper', h('div.center', {style: 'border-bottom:3px double #7a5a2a;padding-bottom:5px;margin-bottom:6px'}, h('div', {style: 'font-size:22px;font-weight:700;letter-spacing:.02em'}, 'The Monday Manifest'), h('div.small.mute', R.date(S) + ' · Month of ' + D.MONTHS[S.month].name + ' · Diesel ' + R.money(R.pump(S, 0)))), n.slice().sort((a, b) => (b.big ? 1 : 0) - (a.big ? 1 : 0)).map(item), n.length ? null : h('p.center.mute', 'Nothing happened. This is front page news.'), L ? h('p.small.center', {style: 'border-top:1px solid #b39d6c;margin-top:6px;padding-top:6px'}, 'Last week your company ' + (L.cash >= 0 ? 'made ' : 'lost '), h('b', {cls: L.cash >= 0 ? 'good' : 'bad'}, R.money(Math.abs(L.cash))), '. You hold ', h('b', Math.round(R.share(S, 0)) + '%'), ' of the market.') : null), buttons: [{label: 'On with it', main: true}]});
        snd('page');
        return dlg.done;
    };
    /* Something that wants an answer. */
    X.event = async function (ev) {
        const S = G.S, t = FL.E.text(S, ev);
        snd('event');
        if (t.t !== undefined) FL.Map.centre(t.t);
        const i = await UI.open({title: t.title, cls: 'choice', body: h('div.row', {style: 'gap:12px;align-items:flex-start'}, t.boss ? UI.portrait(t.boss) : t.hero ? UI.portrait(t.hero) : null, h('p.lead.grow', t.text)), buttons: t.opts.map((o, k) => ({label: o.label, note: o.note, off: o.off, v: k, main: k === 0 && !o.off}))}).done;
        const r = FL.E.go(S, ev, i === undefined ? t.opts.length - 1 : i);
        FL.Map.sync(); FL.Game.refresh();
        if (r) await UI.say(t.title, r);
    };

    /* ================================================================ the end */
    X.end = async function () {
        const S = G.S, d = S.done, n = R.score(S, 0), P = S.players[0];
        FL.Snd.music('title'); snd(d.win ? 'win' : 'lose');
        const best = R.heroes(S, 0).sort((a, b) => b.lvl - a.lvl)[0];
        FL.Main.fame({n, title: R.title(n), name: P.name, win: d.win, week: S.week, scen: S.scen, level: S.level});
        return UI.open({title: d.win ? 'You run the country’s freight' : 'That’s the end of that', cls: 'mid', body: [h('p.lead', d.why), h('div.row', {style: 'gap:14px;margin:12px 0;align-items:flex-start'}, best ? UI.portrait(best.id) : d.who > 0 ? UI.portrait(S.players[d.who].id) : null, h('div.plate.grow', UI.line('Weeks', S.week), UI.line('Share of the market', Math.round(R.share(S, 0)) + '%'), UI.line('Pallets delivered', (P.moved || 0).toLocaleString('en-AU')), UI.line('Earned from freight', R.money(P.earned || 0)), UI.line('Rivals seen off', S.players.filter(o => o.i && !o.alive).length), best ? UI.line('Best driver', name(best.id) + ', level ' + best.lvl) : null, UI.line('Score', n))), h('p.center', 'History will remember you as'), h('p.center.gold', {style: 'font-size:24px;font-weight:700;line-height:1.25'}, R.title(n) + '.'), X.chart(S, 520, 170)], buttons: [{label: 'Back to the depot', main: true}]}).done;
    };

    X.howto = () => UI.open({title: 'How to run a freight company', cls: 'wide', x: true, buttons: [{label: 'Right', main: true}], body: h('div.col', [
        ['truck', 'Each turn is a week', 'Click somewhere to plan a trip, and click it again to go. The dots show how far your driver gets this week. When everyone’s driven as far as they can, end the week.'],
        ['pallet', 'Freight pays the bills', 'Load up at your depots, or at any depot nobody owns, and take it where it says. Deliveries earn cash and experience. Deliveries to a rival’s depot still count.'],
        ['depot', 'Depots grow', 'Each depot can build one thing a week. Sales offices earn money, lots sell trucks, the crib room hires drivers. Small towns each do one useful thing, forever.'],
        ['fist', 'Showdowns', 'When two convoys can’t agree, they lean on each other until somebody goes home. Hustle adds pressure, Grit takes it. Truck numbers matter more than either.'],
        ['driver', 'Drivers are your heroes', 'They level up, learn skills, wear gear and remember things. Level 15 is twenty years in the chair, and worth a small army.'],
        ['undercut', 'You don’t have to fight', 'Undercut a rival until their customers leave, buy a depot outright, lock up your own towns with exclusive contracts, or sign a truce and get on with it.'],
        ['spade', 'Something was lost in 1978', 'Big Things have plaques. Each plaque narrows the search.'],
        ['book', 'Keys', 'N next driver, Enter go (or use whatever you’re parked at), Z park for the week, E end week, D depot, H driver, T tricks, B books, R rivals, F freight, M atlas, arrows to look around, + and − to zoom. Right-click (or press and hold) anything to ask what it is.']
    ].map(q => h('div.row', {style: 'align-items:flex-start;gap:12px'}, UI.icon(q[0], {w: 34, h: 34}), h('div.grow', h('b.gold', q[1]), h('div', UI.tap(q[2]))))))}).done;
    X.settings = function () {
        const o = UI.opts, save = () => { FL.Main.keepOpts(); FL.Snd.levels(); FL.Snd.toggle(); }, tick = (k, t, note) => h('label.row', {style: 'cursor:pointer;padding:3px 0'}, h('input', {type: 'checkbox', checked: o[k] ? true : null, style: 'width:20px;height:20px;accent-color:var(--gold)', onchange: e => { o[k] = e.target.checked; save(); }}), h('span', t, note ? h('div.small.mute', note) : null));
        return UI.open({title: 'Settings', x: true, buttons: [{label: 'Done', main: true}], body: h('div.col', {style: 'gap:6px;min-width:270px'}, tick('music', 'Music'), tick('sound', 'Sound effects'), h('label', 'Volume', h('input', {type: 'range', min: 0, max: 100, value: Math.round(o.vol * 100), oninput: e => { o.vol = e.target.value / 100; save(); }})), h('hr'), h('div.lab', 'Speed'), UI.speedTabs(), h('hr'), tick('askEnd', 'Ask before ending the week', 'Only when a driver still has a fair way to go'), tick('news', 'Show The Monday Manifest every week', 'Off: only when something big happens'))}).done;
    };
    UI.speedTabs = function () { const box = h('div'), draw = () => { box.textContent = ''; box.append(UI.tab([[1, 'Scenic'], [2, 'Highway'], [4, 'Late'], [0, 'Instant']], UI.opts.speed, v => { UI.opts.speed = v; FL.Main.keepOpts(); draw(); })); }; draw(); return box; };
})();
