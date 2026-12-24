/* Screens, input and the main loop. */
(function () {
    'use strict';
    const C = R.C, PAL = R.PAL, K = R.career, V = R.view, A = R.audio, KEY = 'cargooffice.truck-rally', STEP = 1 / 60;
    const $ = id => document.getElementById(id), ui = $('ui');
    let G = null, race = null, mode = 'boot', acc = 0, last = 0, after = null, hints = [], talkAt = 0, saveFails = false, demoWorld = null, tab = 'race';

    /* ================================================================ saving */
    const save = () => {
        if (!G) return;
        G.savedAt = Date.now();
        try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { if (!saveFails) { saveFails = true; toast('This browser won’t save. Your career ends when you close the tab.'); } }
    };
    function load() {
        let raw = null;
        try { raw = localStorage.getItem(KEY); } catch (e) { return null; }
        if (!raw) return null;
        try { const o = JSON.parse(raw); if (K.valid(o)) return K.adopt(o); } catch (e) { /* unreadable */ }
        try { localStorage.setItem(KEY + '.unreadable', raw); } catch (e) { /* no room for a copy */ }
        return null;
    }
    const prefs = () => G ? G.settings : prefs.own = prefs.own || {music: true, sfx: true, scan: true};
    const applyPrefs = () => { const p = prefs(); A.sfx = p.sfx; if (A.music !== p.music) { A.music = p.music; A.sync(); } };

    /* ================================================================ building screens */
    function el(tag, o) {
        const n = document.createElement(tag);
        Object.keys(o || {}).forEach(k => {
            const v = o[k];
            if (k === 'on') n.addEventListener('click', v);
            else if (k === 'text') n.textContent = v;
            else if (v === true) n.setAttribute(k, '');
            else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v);
        });
        for (let i = 2; i < arguments.length; i++) [arguments[i]].flat(9).forEach(q => { if (q !== null && q !== undefined && q !== false) n.append(q); });
        return n;
    }
    const btn = (label, fn, o) => {
        o = o || {};
        return el('button', {type: 'button', class: 'b ' + (o.cls || ''), 'aria-disabled': o.off ? 'true' : null, 'aria-pressed': o.on === undefined ? null : String(!!o.on), on: () => { A.wake(); if (o.off) { A.sound('no'); return; } A.sound(o.snd || 'blip'); fn(); }}, label);
    };
    const box = (title, kids, cls) => el('section', {class: 'box ' + (cls || '')}, title ? el('h2', {text: title}) : null, kids);
    const para = (s, cls) => el('p', {class: cls || '', text: s});
    const gauge = (f, full, cls) => { const m = el('div', {class: 'gauge ' + (cls || '')}), a = el('i'), b = el('u'); b.style.width = Math.min(100, Math.max(0, (full === undefined ? f : full) * 100)) + '%'; a.style.width = Math.min(100, Math.max(0, f * 100)) + '%'; m.append(b, a); return m; };
    function toast(s, kind) { const t = el('div', {class: 'toast ' + (kind || ''), text: s}); $('toasts').append(t); while ($('toasts').childElementCount > 3) $('toasts').firstChild.remove(); setTimeout(() => t.remove(), 4600); }
    function screen(cls, kids) {
        const keep = ui.className === cls ? ui.scrollTop : 0;
        ui.className = cls;
        ui.replaceChildren(...[].concat(kids).filter(Boolean));
        ui.scrollTop = keep;
        document.body.classList.toggle('driving', cls === '');
    }

    /* ---------------------------------------------------------------- boot and title */
    function boot() {
        mode = 'boot';
        const lines = ['**** CARGOOFFICE 64 BASIC V2 ****', '64K RAM SYSTEM  38911 PALLETS FREE', '', 'READY.', 'LOAD "TRUCK RALLY",8,1', '', 'SEARCHING FOR TRUCK RALLY', 'LOADING', 'READY.', 'RUN'];
        const pre = el('pre'), cur = el('span', {class: 'cursor', text: '■'});
        screen('boot', [pre, el('p', {class: 'skip', text: 'Press anything'})]);
        pre.append(cur);
        let i = 0, done = false;
        const go = () => { if (done) return; done = true; clearInterval(timer); removeEventListener('keydown', go); ui.removeEventListener('pointerdown', go); A.wake(); title(); };
        const timer = setInterval(() => { if (i < lines.length) cur.before(lines[i++] + '\n'); else go(); }, 230);
        addEventListener('keydown', go);
        ui.addEventListener('pointerdown', go);
    }
    function demo() {
        const list = R.TRACKS.filter(t => !t.night && !t.secret && t.w < 3000), t = list[Math.floor(Math.random() * list.length)];
        demoWorld = demoWorld || R.buildWorld(t, 11);
        const all = K.rivals(1);
        all.push({id: 'me', name: 'You', ai: true, skill: 0.95, col: C.orange, look: {shape: 'prawn'}, freight: R.freight('tiles'), pallets: 34, trailers: R.rig(34), coffees: 3, spec: R.makeSpec(R.truck('prawn'), {freight: R.freight('tiles'), pallets: 34, trailers: R.rig(34), ups: {engine: 5, tyres: 5}})});
        all.forEach((e, i) => { e.grid = i; });
        race = new R.Race({world: demoWorld, entrants: all, laps: 9, seed: Date.now() % 999});
        race.me = race.trucks[Math.floor(Math.random() * 6)];
        V.load(demoWorld);
        mode = 'demo';
    }
    function title() {
        const saved = load();
        document.body.classList.remove('driving');
        A.engine(false);
        A.play('title');
        demo();
        screen('title', [
            el('div', {class: 'logo'}, el('small', {text: 'The Great Australian'}), el('h1', {text: 'Truck Rally'})),
            el('nav', {},
                saved ? btn('Continue: ' + R.DIVISIONS[saved.div].name + ', round ' + (saved.round + 1), () => { G = saved; applyPrefs(); hq('race'); }, {cls: 'go'}) : null,
                btn('New career', () => saved ? confirmNew() : newCareer(), {cls: saved ? '' : 'go'}),
                btn('How to play', () => howto(title)),
                btn('Settings', () => settings(title, saved))),
            el('p', {class: 'credit', text: 'CargoOffice Games. No tiles were harmed. That isn’t true.'})
        ]);
    }
    function confirmNew() {
        overlay('Start again?', [para('You have a career in progress. Starting a new one replaces it.'), el('div', {class: 'btns'}, btn('Keep my career', title, {cls: 'go'}), btn('Replace it', newCareer))]);
    }
    function overlay(head, kids) { screen('over', box(head, kids, 'narrow')); }
    function newCareer() {
        const name = el('input', {type: 'text', maxlength: 12, 'aria-label': 'Your name', placeholder: 'Your name', autocomplete: 'off'});
        const go = () => { G = K.fresh({name: name.value.trim().slice(0, 12) || 'You', settings: Object.assign({}, prefs())}); save(); hq('race'); };
        name.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        overlay('New career', [
            para('Your uncle has left you a 1983 Wombat, a second-hand trailer and a rally entry form. He also left $3,000, in coins.'),
            para('Eight rounds. Win the division to move up. Freight pays the bills, if any of it arrives.'),
            el('label', {class: 'field'}, 'Name on the door', name), el('div', {class: 'btns'}, btn('Start the engine', go, {cls: 'go'}), btn('Back', title))]);
        name.focus();
    }
    function howto(back) {
        const row = (k, s) => [el('dt', {text: k}), el('dd', {text: s})];
        overlay('How to play', [
            el('dl', {}, row('↑ ↓ or W S', 'Go, and brake. Hold brake to reverse. It beeps.'), row('← → or A D', 'Steer'), row('Space', 'Drink an iced coffee, for a burst of speed'), row('H', 'Horn. Wildlife takes notice'), row('P or Esc', 'Pull over')),
            para('The needle under your freight shows sideways force. Keep it out of the red and fragile freight stays whole. Rough ground and knocks break things too.'),
            para('A heavy load is slower everywhere, and pushes you if you brake while bent. A light one is quick, and gets blown about.'),
            para('Gamepads work. On a phone, the truck drives itself forward and you steer.'), el('div', {class: 'btns'}, btn('Got it', back, {cls: 'go'}))]);
    }
    function settings(back, saved) {
        if (!G && saved) prefs.own = saved.settings;
        const p = prefs(), tog = (k, label) => btn(label + ': ' + (p[k] ? 'on' : 'off'), () => { p[k] = !p[k]; applyPrefs(); if (G) save(); else if (saved) try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* not saved */ } settings(back, saved); }, {on: p[k]});
        overlay('Settings', [el('div', {class: 'stackb'}, tog('music', 'Music'), tog('sfx', 'Sound effects'), tog('scan', 'Scanlines')), el('div', {class: 'btns'}, btn('Done', back, {cls: 'go'}))]);
    }

    /* ---------------------------------------------------------------- small pictures */
    const pathCache = {};
    function trackMap(t) {
        const P = pathCache[t.id] = pathCache[t.id] || R.makePath(t.pts), k = Math.min(150 / t.w, 84 / t.h), c = el('canvas', {class: 'px map', width: Math.ceil(t.w * k) + 4, height: Math.ceil(t.h * k) + 4, 'aria-hidden': 'true'}), g = c.getContext('2d');
        const col = {tarmac: C.light, dirt: C.orange, gravel: C.grey, ice: C.cyan}[t.road];
        if (t.water) { g.fillStyle = PAL[C.blue]; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (t.water(x / k, y / k)) g.fillRect(x, y, 1, 1); }
        g.fillStyle = PAL[col];
        for (let i = 0; i < P.N; i++) g.fillRect(P.x[i] * k | 0, P.y[i] * k | 0, 3, 3);
        const s = Math.floor(t.start * P.N);
        g.fillStyle = PAL[C.yellow]; g.fillRect((P.x[s] * k | 0) - 1, (P.y[s] * k | 0) - 1, 5, 5);
        c.style.width = c.width * 2 + 'px';
        return c;
    }
    const LAND = '142.5,-10.7 143.5,-14.3 145.3,-15.2 146.4,-19 149.6,-22.3 153.1,-25.8 153.6,-28.6 152.5,-32.2 150,-37.1 146.4,-39.1 143.5,-38.8 140,-37.4 138.1,-35.6 138,-34.2 136.9,-35.2 137.8,-32.6 136,-34.9 134.2,-33 131.2,-31.5 126,-32.3 123.5,-33.9 118,-35 115.1,-34.3 115.7,-31.8 113.4,-26.2 113.8,-22.6 118.6,-20.3 122.2,-18 124.4,-16.3 126.9,-13.8 129.6,-14.9 130.8,-12.4 135,-12.2 136.8,-12.2 135.5,-14.9 139.2,-17.4 140.9,-17.5 141.6,-12.6'.split(' ').map(s => s.split(',').map(Number));
    const TAS = [[144.7, -40.7], [148.3, -40.9], [147.9, -43.2], [146, -43.5]];
    function country() {
        const px = q => (q[0] - 112) * 2.9, py = q => (-q[1] - 10) * 3.3, c = el('canvas', {class: 'px map', width: 126, height: 114, role: 'img', 'aria-label': 'Map of the season'}), g = c.getContext('2d');
        const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const xi = px(P[i]), yi = py(P[i]), xj = px(P[j]), yj = py(P[j]); if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r; } return r; };
        for (let y = 0; y < 114; y++) for (let x = 0; x < 126; x++) if (inside(LAND, x, y) || inside(TAS, x, y)) { g.fillStyle = PAL[(x + y * 2) % 5 === 0 ? C.pink : C.orange]; g.fillRect(x, y, 1, 1); }
        const cal = K.calendar(G);
        cal.forEach((t, i) => { const q = [t.lon, t.lat], done = i < G.round, now = i === G.round; g.fillStyle = PAL[0]; g.fillRect((px(q) | 0) - 3, (py(q) | 0) - 3, 7, 7); g.fillStyle = PAL[now ? C.yellow : done ? C.green : C.white]; g.fillRect((px(q) | 0) - 2, (py(q) | 0) - 2, now ? 5 : 4, now ? 5 : 4); });
        c.style.width = '252px';
        return c;
    }
    function picture(truck, o) {
        o = o || {};
        const c = el('canvas', {class: 'px', 'aria-hidden': 'true'});
        R.portrait(c, truck, o.col, o.f, o.pallets, 0, o.extra);
        c.style.width = c.width * (o.scale || 3) + 'px';
        return c;
    }

    /* ---------------------------------------------------------------- headquarters */
    const TABS = [['race', 'Next race'], ['garage', 'Garage'], ['office', 'Office'], ['side', 'Side events'], ['fridge', 'Fridge']];
    function hq(t) {
        tab = t || tab;
        mode = 'menu';
        A.engine(false);
        A.play('yard');
        const D = R.DIVISIONS[G.div], cal = K.calendar(G);
        const head = el('header', {}, el('div', {class: 'who'}, el('b', {text: G.name === 'You' ? 'Your depot' : G.name + '’s depot'}), el('span', {text: D.name + ' division, round ' + (G.round + 1) + ' of ' + cal.length})),
            el('div', {class: 'cash'}, el('b', {text: R.money(Math.round(G.cash * 100) / 100)}), el('span', {text: 'Fame ' + G.fame})));
        const nav = el('nav', {class: 'tabs', 'aria-label': 'Depot'}, TABS.map(q => btn(q[1], () => hq(q[0]), {on: tab === q[0]})), btn('Menu', menu));
        screen('hq', [head, nav, el('main', {class: 'tab-' + tab}, ({race: raceTab, garage: garageTab, office: officeTab, side: sideTab, fridge: fridgeTab})[tab]())]);
        K.news(G).forEach(n => { A.sound('magnet'); toast(n.kind === 'truck' ? 'New truck available: ' + n.t.name : 'New fridge magnet: ' + n.m.name, 'good'); });
        save();
    }
    function menu() {
        overlay('Depot', [el('div', {class: 'stackb'}, btn('Back to work', () => hq(), {cls: 'go'}), btn('How to play', () => howto(() => hq())), btn('Settings', () => settings(() => hq())), btn('Save and leave', () => { save(); title(); }))]);
    }
    const again = () => { save(); hq(); };

    function raceTab() {
        const t = K.track(G), offers = K.offers(G), L = K.load(G), max = K.maxPallets(G);
        const feats = [t.road === 'tarmac' ? 'Tarmac' : t.road === 'ice' ? 'Ice' : t.road === 'gravel' ? 'Gravel' : 'Dirt', t.laps + ' laps', t.night && 'Night', t.rain && 'Rain', t.wind && 'Crosswind', t.holes && 'Mine shafts', t.toll && 'Tolls', t.animals && {sheep: 'Sheep', roo: 'Kangaroos', emu: 'Emus', camel: 'Camels', croc: 'Crocodiles', devil: 'Devils'}[t.animals.kind]].filter(Boolean);
        const lap = G.best.laps[t.id];
        const where = box('Round ' + (G.round + 1) + ': ' + t.name, [el('div', {class: 'maps'}, trackMap(t)), para(t.blurb), el('p', {class: 'tags'}, feats.map(f => el('span', {text: f}))), lap ? para('Your best lap: ' + V.clock(lap), 'dim') : null, el('div', {class: 'maps'}, country())]);

        const est = o => o.pay * Math.min(G.load.pallets || max, max);
        const list = offers.map(o => {
            const f = R.freight(o.id), on = !!L.offer && L.offer.id === o.id;
            const b = btn('', () => { G.load.freight = o.id; again(); }, {cls: 'offer', on, snd: 'pick'});
            const frag = f.frag === 0 ? 'Unbreakable' : f.frag < 2 ? 'Tough' : f.frag < 5 ? 'Breakable' : f.frag < 8 ? 'Fragile' : 'Do not breathe';
            b.append(el('b', {text: f.name}), el('em', {text: R.money(o.pay) + ' a pallet'}), el('span', {}, (f.t < 0.3 ? 'Light' : f.t < 0.8 ? 'Medium' : 'Heavy') + '. ' + frag + '. ', el('i', {text: f.quirkText || f.text})));
            b.querySelector('b').style.setProperty('--c', PAL[f.col === 0 ? C.dark : f.col]);
            return b;
        });
        const empty = btn('', () => { G.load.freight = null; again(); }, {cls: 'offer', on: !L.offer, snd: 'pick'});
        empty.append(el('b', {text: 'No freight'}), el('em', {text: '$0'}), el('span', {text: 'Leave the trailer at home. Fast, free and unpaid.'}));
        const slider = el('input', {type: 'range', min: 1, max, step: 1, value: Math.max(1, L.pallets || G.load.pallets), 'aria-label': 'Pallets on board', disabled: !L.offer});
        const count = el('b', {text: L.pallets + ' of ' + max});
        slider.addEventListener('input', () => { G.load.pallets = +slider.value; count.textContent = slider.value + ' of ' + max; stats.replaceWith(stats = statBox()); });
        slider.addEventListener('change', () => { A.sound('blip'); save(); });
        const load = box('Freight', [el('div', {class: 'offers'}, list, empty), el('label', {class: 'field'}, el('span', {}, 'Pallets on board ', count), slider), max < 34 ? para('A bigger trailer would carry ' + (max < 26 ? '26 or 34' : '34') + '. See the garage.', 'dim') : null]);

        let stats = statBox();
        function statBox() {
            const Q = K.load(G), s = K.mySpec(G), e = K.mySpec(G, {empty: true}), tr = R.truck(G.truck), own = G.own[G.truck];
            const row = (n, a, b, k) => el('div', {class: 'stat'}, el('span', {text: n}), gauge(a / k, b / k), el('b', {text: Math.round((a / b - 1) * 100) ? Math.round((a / b - 1) * 100) + '%' : ''}));
            return el('div', {class: 'stats'}, el('div', {class: 'rig'}, picture(tr, {f: Q.freight, pallets: Q.pallets, col: K.colour(G), extra: K.look(G).extra, scale: 4})),
                row('Pull', s.acc, e.acc, 92), row('Top speed', s.top, e.top, 262), row('Cornering', s.grip, e.grip, 1.32), row('Braking', s.brake, e.brake, 152),
                el('div', {class: 'stat'}, el('span', {text: 'Condition'}), gauge(own.cond, own.cond, own.cond < 0.5 ? 'bad' : ''), el('b', {text: Math.round(own.cond * 100) + '%'})),
                para(Q.offer ? Math.round(s.tonnes * 10) / 10 + ' tonnes. Worth ' + R.money(est(Q.offer)) + ' if it all arrives' + (Q.freight.quirk === 'art' ? ', more if it doesn’t.' : '.') : 'Running empty.', 'sum'));
        }
        const tyres = el('div', {class: 'seg'}, R.TYRES.map(q => btn(q.name, () => { G.load.tyre = q.id; again(); }, {on: K.load(G).tyre.id === q.id, snd: 'pick'})));
        const cost = K.repairCost(G, G.truck);
        const rig = box(R.truck(G.truck).name, [stats, el('div', {class: 'field'}, el('span', {text: 'Tyres'}), tyres, para(K.load(G).tyre.text, 'dim')),
            cost > 0 ? btn('Repair for ' + R.money(cost), () => { K.repair(G, G.truck); again(); }, {off: G.cash < cost, snd: 'cash'}) : null]);
        return [where, load, rig, el('div', {class: 'startbar'}, btn('To the start line', startRace, {cls: 'go big', snd: 'pick'}))];
    }

    function garageTab() {
        const cards = R.TRUCKS.map(t => {
            const own = G.own[t.id], open = K.unlocked(G, t), cur = G.truck === t.id;
            const act = cur ? el('p', {class: 'ok', text: 'You are driving this one'}) : own ? btn('Drive this one', () => { G.truck = t.id; again(); }, {snd: 'pick'}) :
                open ? btn('Buy for ' + R.money(t.price), () => { K.buyTruck(G, t.id); again(); }, {off: G.cash < t.price, snd: 'cash', cls: G.cash >= t.price ? 'go' : ''}) : para('Locked. ' + t.unlock + '.', 'dim');
            const s = [['Power', t.power], ['Speed', t.top], ['Grip', t.grip], ['Tough', t.tough]].map(q => el('div', {class: 'stat'}, el('span', {text: q[0]}), gauge(q[1] / 10)));
            const pic = picture(t, {col: own && own.paint !== undefined ? own.paint : undefined});
            if (!open) pic.classList.add('shadow');
            return el('article', {class: 'box truck' + (cur ? ' cur' : '') + (t.silly ? ' silly' : '')}, el('div', {class: 'shot'}, pic), el('h3', {text: open ? t.name : '? ? ?'}), open ? para(t.text) : null, open && t.traitText ? para(t.traitText, 'trait') : null, open ? s : null, act);
        });
        const ups = R.UPGRADES.map(u => {
            const l = G.own[G.truck].ups[u.id] || 0, c = R.upCost(u, l), full = l >= R.UP_MAX;
            return el('div', {class: 'up'}, el('div', {}, el('b', {text: u.name}), el('span', {class: 'pips', role: 'img', 'aria-label': 'Level ' + l + ' of ' + R.UP_MAX}, [0, 1, 2, 3, 4].map(i => el('i', {class: i < l ? 'on' : ''}))), para(u.text, 'dim')),
                btn(full ? 'Fitted' : R.money(c), () => { K.upgrade(G, u.id); again(); }, {off: full || G.cash < c, snd: 'cash'}));
        });
        const paints = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15].map(c => { const b = btn('', () => { G.own[G.truck].paint = c; again(); }, {cls: 'swatch', on: K.colour(G) === c, snd: 'pick'}); b.style.background = PAL[c]; b.setAttribute('aria-label', 'Paint ' + Object.keys(C).find(k => C[k] === c)); return b; });
        const tr = R.TRAILERS[G.trailer], nx = R.TRAILERS[G.trailer + 1], rc = K.repairCost(G, G.truck);
        return [
            box(R.truck(G.truck).name + ' workshop', [el('div', {class: 'bench'}, el('div', {class: 'rig'}, picture(R.truck(G.truck), {col: K.colour(G), extra: K.look(G).extra, scale: 5})), el('div', {class: 'field'}, el('span', {text: 'Paint'}), el('div', {class: 'paints'}, paints)),
                rc > 0 ? btn('Repair for ' + R.money(rc), () => { K.repair(G, G.truck); again(); }, {off: G.cash < rc, snd: 'cash'}) : para('Nothing needs fixing.', 'dim')),
                el('div', {class: 'ups'}, ups, el('div', {class: 'up'}, el('div', {}, el('b', {text: tr.name}), para('Carries ' + tr.pallets + ' pallets.' + (nx ? ' ' + nx.name + ' carries ' + nx.pallets + '.' : ' The full 34.'), 'dim')), nx ? btn(R.money(nx.price), () => { K.buyTrailer(G); again(); }, {off: G.cash < nx.price, snd: 'cash'}) : null))], 'shop'),
            el('div', {class: 'lot'}, cards)
        ];
    }

    function officeTab() {
        const slots = K.slots(G);
        const sp = R.SPONSORS.map(s => {
            const on = G.sponsors.includes(s.id), open = G.fame >= s.fame, full = !on && G.sponsors.length >= slots;
            return el('div', {class: 'up' + (on ? ' cur' : '')}, el('div', {}, el('b', {text: open ? s.name : 'Interested at fame ' + s.fame}), open ? para(R.money(Math.round(s.pay * Math.sqrt(R.DIVISIONS[G.div].pay))) + ' a race. ' + s.goal + '.' + (s.perkText ? ' ' + s.perkText + '.' : ''), 'dim') : null),
                open ? btn(on ? 'Drop' : 'Sign', () => { K.toggleSponsor(G, s.id); again(); }, {off: full, on, snd: 'pick'}) : null);
        });
        const crew = R.CREW.map(c => el('div', {class: 'up' + (G.crew[c.id] ? ' cur' : '')}, el('div', {}, el('b', {text: c.name}), para(R.money(c.wage) + ' a race. ' + c.text, 'dim')), btn(G.crew[c.id] ? 'Let go' : 'Hire', () => { G.crew[c.id] = !G.crew[c.id]; again(); }, {on: !!G.crew[c.id], snd: 'pick'})));
        const spare = Object.keys(G.own).filter(id => id !== G.truck);
        const runs = ['Adelaide', 'Dubbo', 'Mildura', 'Toowoomba', 'Geelong', 'Albury', 'Broome', 'Ballarat'];
        const table = K.standings(G);
        return [
            box('Sponsors, ' + G.sponsors.length + ' of ' + slots, [para('They pay after each race, if you do what they asked.' + (slots < 3 ? ' A third will fit at fame 25.' : ''), 'dim'), sp]),
            box('Crew', [para('Paid every race, whether or not you win it.', 'dim'), crew]),
            el('div', {class: 'col'},
                box('Contract runs', [para('Trucks you aren’t racing earn their keep.', 'dim'), spare.length ? spare.map((id, i) => el('div', {class: 'up'}, el('div', {}, el('b', {text: R.truck(id).name}), para('On the ' + runs[i % runs.length] + ' run', 'dim')), el('b', {class: 'ok', text: '+' + R.money(K.runPay(G, id))}))) : para('You only own one truck. It’s busy.')]),
                box(R.DIVISIONS[G.div].name + ' standings', el('ol', {class: 'table'}, table.map(r => el('li', {class: r.id === 'me' ? 'me' : ''}, el('span', {text: r.name}), el('b', {text: r.pts}))))))
        ];
    }

    function sideTab() {
        const key = G.season + '-' + G.div + '-' + G.round;
        const pics = {caravan: 'drover', forklift: null, endurance: 'brolga', express: 'wombat'};
        return K.SIDE.map(s => {
            const paid = G.paid[s.id] === key;
            const pic = pics[s.id] ? picture(R.truck(pics[s.id]), s.id === 'endurance' ? {f: R.freight('beetroot'), pallets: 34, col: C.sky} : s.id === 'express' ? {col: C.yellow} : {}) : (() => { const c = el('canvas', {class: 'px'}); R.portrait(c, {shape: 'forklift', col: C.orange}); c.style.width = c.width * 3 + 'px'; return c; })();
            return box(s.name, [el('div', {class: 'shot'}, pic), para(s.goal), para(G.best[s.id] ? 'Best: ' + (s.unit === 'dollars' ? R.money(G.best[s.id]) : G.best[s.id].toLocaleString('en-AU') + ' points') : 'Not tried yet.', 'dim'), para(paid ? 'Already paid this round. You can still go again for the score.' : 'Pays once each round.', paid ? 'dim' : 'ok'), btn('Enter', () => startSide(s.id), {cls: 'go', snd: 'pick'})], 'event');
        });
    }
    function fridgeTab() {
        const got = R.MAGNETS.filter(m => G.magnets[m.id]).length, cols = [C.red, C.green, C.purple, C.orange, C.blue, C.brown];
        return [
            box('The fridge, ' + got + ' of ' + R.MAGNETS.length + ' magnets', el('div', {class: 'fridge'}, R.MAGNETS.map((m, i) => { const have = G.magnets[m.id], n = el('div', {class: 'magnet' + (have ? ' have' : ''), title: m.hint}, el('b', {text: have ? m.name : '?'}), el('span', {text: m.hint})); if (have) { n.style.background = PAL[cols[i % cols.length]]; n.style.transform = 'rotate(' + ((i * 47) % 7 - 3) + 'deg)'; } return n; })), 'wide'),
            box('The paperwork', el('dl', {class: 'facts'}, [['Races', G.count.races], ['Wins', G.count.wins], ['Podiums', G.count.podiums], ['Division titles', G.titles], ['Pallets broken', G.count.broken], ['Tolls paid', R.money(G.count.tolls * 4.5)], ['Best freight', R.money(G.best.freight)]].map(q => [el('dt', {text: q[0]}), el('dd', {text: String(q[1])})])))
        ];
    }

    /* ================================================================ getting on the track */
    function begin(def, make, onEnd, tune) {
        mode = 'loading';
        screen('', []);
        A.play(null);
        const words = ['LOADING "' + def.name.toUpperCase().slice(0, 26) + '"', '', def.place ? def.place.toUpperCase() : ''], t0 = performance.now();
        let ready = false;
        const flash = () => { if (mode !== 'loading') return; V.bars(words); if (ready && performance.now() - t0 > 850) start(); else setTimeout(flash, 55); };
        flash();
        setTimeout(() => {
            demoWorld = null;
            const w = R.buildWorld(def, 11);
            race = new R.Race(make(w));
            V.load(w);
            if (G.crew.spotter && w.path && race.mode === 'race') V.paintLine(w);
            ready = true;
        }, 130);
        function start() {
            mode = 'race'; acc = 0; after = onEnd; talkAt = 0; race.banged = false;
            const c = race.me.cargo;
            V.banner(def.name.length > 22 ? def.place.split(',')[0].toUpperCase() : def.name.toUpperCase(), C.yellow, 2.4, race.mode === 'race' ? race.laps + ' LAPS' + (c ? ', ' + c.pallets + ' PALLETS OF ' + c.f.name.toUpperCase() : '') : '');
            A.wake(); A.play(tune || 'race'); A.duck(true); A.engine(true);
            hints = race.mode === 'race' && G.count.races === 0 ? [[-3, 'Arrow keys or WASD to drive. Space for iced coffee.'], [5, 'White needle, bottom left: keep it out of the red.'], [11, 'Slow in, fast out. The tiles are watching.'], [18, 'H for horn. P to pull over.']] : [];
            if (document.body.classList.contains('touch') && hints.length) hints[0][1] = 'You steer, the truck goes. Brake for corners.';
        }
    }
    const startRace = () => { save(); begin(K.track(G), w => K.raceOpts(G, w), r => finishRace(r, false)); };
    const startSide = id => { save(); begin(R.ARENAS[id], w => K.sideOpts(G, id, w), r => sideResult(id, r)); };

    function pause() {
        if (mode !== 'race') return;
        mode = 'paused';
        A.engine(false); A.play(null);
        const isRace = race.mode === 'race';
        screen('over', box('Pulled over', [el('div', {class: 'stackb'}, btn('Keep driving', resume, {cls: 'go'}), btn('Settings', () => settings(() => { mode = 'race'; pause(); })),
            btn(isRace ? 'Retire from the race' : 'Leave the event', () => { if (isRace) finishRace(race, true); else sideResult(race.o.mode, race); }), isRace ? para('Retiring counts as last. The freight isn’t delivered and isn’t paid for.', 'dim') : null)], 'narrow'));
    }
    function resume() { screen('', []); mode = 'race'; acc = 0; A.play('race'); A.duck(true); A.engine(true); }

    /* ---------------------------------------------------------------- results */
    function finishRace(r, retired) {
        mode = 'menu';
        A.engine(false); A.duck(false); A.play('yard');
        const res = K.settle(G, r, retired);
        A.sound(res.pos <= 3 && !retired ? 'win' : 'lose');
        save();
        const names = id => id === 'me' ? G.name : R.RIVALS.find(q => q.id === id).name, net = Math.round((res.after - res.before) * 100) / 100;
        const cont = () => res.season ? seasonEnd(res.season) : hq('race');
        screen('hq results', [
            el('section', {class: 'paper'}, el('p', {class: 'mast'}, el('b', {text: 'The Bulk Haulier'}), el('span', {text: '$4.50 incl. GST'})), el('h2', {text: res.headline})),
            el('main', {class: 'tab-results'},
                box(retired ? 'Did not finish' : 'Finished ' + ['', '1st', '2nd', '3rd', '4th', '5th', '6th'][res.pos], [el('ol', {class: 'table'}, res.table.map((id, i) => el('li', {class: id === 'me' ? 'me' : ''}, el('span', {text: names(id)}), el('b', {text: '+' + R.POINTS[i]})))), res.best ? para('Best lap ' + V.clock(res.best) + (res.record ? ', a new record for you' : ''), res.record ? 'ok' : 'dim') : null]),
                box('Docket', [el('table', {class: 'docket'}, el('tbody', {}, res.lines.map(l => el('tr', {class: l[1] < 0 ? 'neg' : l[1] === 0 ? 'nil' : ''}, el('th', {}, l[0], l[2] ? el('span', {text: l[2]}) : null), el('td', {text: R.money(l[1])}))), el('tr', {class: 'total'}, el('th', {text: 'Total'}), el('td', {text: R.money(net)})))), res.note ? para(res.note, 'dim') : null]),
                box('Standings', [el('ol', {class: 'table'}, (res.season ? res.season.table : K.standings(G)).map(q => el('li', {class: q.id === 'me' ? 'me' : ''}, el('span', {text: q.name}), el('b', {text: q.pts})))), res.fame ? para('Fame +' + res.fame, 'ok') : null, btn(res.season ? 'To the presentation night' : 'Back to the depot', cont, {cls: 'go big'})]))
        ]);
    }
    function seasonEnd(s) {
        A.sound(s.won ? 'win' : 'lose');
        const D = R.DIVISIONS[s.div].name;
        overlay(s.champion ? 'Champion of everything' : s.won ? D + ' champion' : 'Season over', [
            el('ol', {class: 'table'}, s.table.map(q => el('li', {class: q.id === 'me' ? 'me' : ''}, el('span', {text: q.name}), el('b', {text: q.pts})))),
            para(s.champion ? 'There is nobody left to beat. The trophy is larger than the truck and will need its own permit.' : s.won ? 'You take the title and ' + R.money(s.pay) + '. The ' + s.up + ' division has faster trucks, better money and the same five people.' : 'You finished ' + ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][s.rank] + ' and earned ' + R.money(s.pay) + '. Win the division to move up. There’s always next year.'),
            s.won && s.div === 0 ? para('Also: someone has found an extra round. Tasmania was left off the calendar.', 'ok') : null,
            el('div', {class: 'btns'}, btn(s.champion ? 'Defend it' : 'Next season', () => hq('race'), {cls: 'go'}))]);
    }
    function sideResult(id, r) {
        mode = 'menu';
        A.engine(false); A.duck(false); A.play('yard');
        const S = K.SIDE.find(q => q.id === id), res = K.settleSide(G, id, r), me = r.me;
        A.sound(res.best || res.pay ? 'win' : 'lose');
        save();
        const facts = {caravan: [['Caravans', r.smashed || 0], ['Score', r.score]], forklift: [['Finished', ['', '1st', '2nd', '3rd', '4th', '5th', '6th'][r.podium] || 'Did not'], ['Boxes left', me.stack + ' of 6'], ['Score', r.score]], endurance: [['Longest train', (r.best || 0) + ' trailers'], ['Checkpoints', r.passed || 0], ['Score', r.score]], express: [['Delivered', r.made || 0], ['Takings', R.money(r.score)]]}[id];
        overlay(S.name, [el('dl', {class: 'facts'}, facts.map(q => [el('dt', {text: q[0]}), el('dd', {text: String(q[1])})])), res.best && res.score ? para('A new best' + (res.was ? ', up from ' + (S.unit === 'dollars' ? R.money(res.was) : res.was) : '') + '.', 'ok') : null,
            para(res.first ? res.pay ? 'You take home ' + R.money(res.pay) + '.' : 'Nothing earned, nothing owed.' : 'Already paid this round, so this one was for the score.'), el('div', {class: 'btns'}, btn('Go again', () => startSide(id)), btn('Back to the depot', () => hq('side'), {cls: 'go'}))]);
    }

    /* ================================================================ what happens in the race, out loud */
    const pick = l => l[Math.floor(Math.random() * l.length)];
    const near = v => v === race.me || Math.hypot(v.x - race.me.x, v.y - race.me.y) < 300;
    function heard(e) {
        const me = race.me, mine = e.v === me;
        switch (e.t) {
            case 'count': V.banner(String(e.n), C.pink, 0.9); A.sound('count'); break;
            case 'go': V.banner(race.mode === 'endurance' ? 'TRUCK!' : 'GO!', C.lime, 1.1); A.sound('go'); break;
            case 'lap': if (mine && e.lap > 1 && race.mode !== 'caravan' && race.mode !== 'endurance') { V.banner(e.lap === race.laps ? 'FINAL LAP' : 'LAP ' + e.lap, C.yellow, 1.5, V.clock(e.time)); A.sound('lap'); } break;
            case 'finish': if (mine) { V.banner(['', '1ST', '2ND', '3RD', '4TH', '5TH', '6TH'][e.pos], e.pos <= 3 ? C.yellow : C.white, 3.2, e.pos === 1 ? 'AND THE FREIGHT?' : ''); A.sound(e.pos <= 3 ? 'win' : 'lap'); } break;
            case 'crash': if (near(e.a)) A.sound('crash', e.k); if ((e.a === me || e.b === me) && e.b && race.t > talkAt) { const o = e.a === me ? e.b : e.a, r = R.RIVALS.find(q => q.id === o.id); if (r) { talkAt = race.t + 5; V.caption(r.name, pick(r.says), r.col); } } break;
            case 'wall': if (near(e.v)) A.sound('crash', e.k); break;
            case 'broke': if (mine) A.sound('broke', e.v.cargo.f.id, e.n); break;
            case 'shift': if (mine) A.sound('shift'); break;
            case 'boost': if (mine) A.sound('boost'); break;
            case 'honk': if (near(e.v) && !(e.v.spec.trait === 'chime')) A.sound('horn'); break;
            case 'chime': A.sound('chime'); break;
            case 'cone': if (near(e.v)) A.sound('cone'); break;
            case 'beast': if (G && G.crew.spotter) V.caption('Spotter', {roo: 'Roo, crossing.', emu: 'Emus. Plural.', sheep: 'Sheep on the track.', camel: 'Camels. Give them room.', croc: 'That log is moving.', devil: 'Devil, fast, left.'}[e.kind], C.green); break;
            case 'beasthit': if (near(e.v)) { A.sound('beast', e.kind); if (mine) A.sound('crash', 50); } break;
            case 'pickup': if (mine) A.sound('pick'); break;
            case 'toll': A.sound('toll'); V.banner('TOLL  $4.50', C.yellow, 1.2); break;
            case 'splash': if (near(e.v)) A.sound('splash'); if (mine) V.banner('SPLASH', C.cyan, 1.3); break;
            case 'tow': if (mine && e.why === 'hole') { A.sound('fall'); V.banner('MINE SHAFT', C.pink, 1.3, 'WATCH YOUR STEP'); } break;
            case 'bees': V.banner('BEES!', C.yellow, 1.2, e.at.name.toUpperCase() + ' HAS NOTICED'); break;
            case 'bang': race.banged = true; A.sound('bang'); V.banner('HAPPY NEW YEAR', C.yellow, 2.4); break;
            case 'jack': if (mine) A.sound('crash', 40); break;
            case 'slick': if (near(e.v) && !mine) V.caption(e.v.name, 'What IS that?', e.v.col); break;
            case 'box': if (mine) A.sound('cone'); break;
            case 'boxhit': if (near(e.v)) A.sound('smash'); break;
            case 'note': if (mine) A.sound('note'); break;
            case 'smash': A.sound('smash'); break;
            case 'gate': A.sound('lap'); break;
            case 'uncouple': A.sound('crash', 140); V.banner('UNCOUPLED', C.pink, 1.4, e.n + (e.n === 1 ? ' TRAILER' : ' TRAILERS') + ' LOST'); break;
            case 'delivered': A.sound('cash'); break;
            case 'loaded': A.sound('pick'); V.banner('LOADED', C.lime, 1); break;
            case 'time': V.banner('TIME', C.yellow, 2); A.sound('horn'); break;
            case 'smoke': if (mine) V.caption('Dash', 'Several lights. All of them.', C.red); break;
        }
    }

    /* ================================================================ input */
    const keys = {}, touch = {}, MAP = {ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'boost', KeyH: 'horn'};
    addEventListener('keydown', e => {
        if (mode !== 'race') { if (mode === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) resume(); return; }
        if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
        if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) pause();
    });
    addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
    addEventListener('blur', () => { Object.keys(keys).forEach(k => { keys[k] = false; }); Object.keys(touch).forEach(k => { touch[k] = false; }); pause(); });
    document.querySelectorAll('#pad [data-k]').forEach(b => {
        const k = b.dataset.k, set = v => e => { e.preventDefault(); touch[k] = v; b.classList.toggle('down', v); };
        b.addEventListener('pointerdown', set(true));
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => b.addEventListener(t, set(false)));
        b.addEventListener('contextmenu', e => e.preventDefault());
    });
    $('pad-pause').addEventListener('click', pause);
    addEventListener('touchstart', () => document.body.classList.add('touch'), {passive: true, once: true});
    let padHeld = false;
    function input() {
        const g = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(Boolean), b = i => !!g && !!g.buttons[i] && g.buttons[i].pressed, ax = g ? g.axes[0] || 0 : 0;
        const onTouch = document.body.classList.contains('touch');
        if (g) { if (b(9) && !padHeld) pause(); padHeld = b(9); }
        const brake = keys.brake || touch.brake || b(1) || b(6);
        return {
            gas: keys.gas || b(0) || b(7) || onTouch && !brake ? 1 : 0, brake: brake ? 1 : 0,
            steer: (keys.right || touch.right || b(15) ? 1 : 0) - (keys.left || touch.left || b(14) ? 1 : 0) || (Math.abs(ax) > 0.15 ? ax : 0), boost: !!(keys.boost || touch.boost || b(2)), horn: !!(keys.horn || touch.horn || b(3))
        };
    }

    /* ================================================================ the loop */
    function frame(now) {
        requestAnimationFrame(frame);
        const dt = Math.min(0.1, (now - last) / 1000 || 0);
        last = now;
        tick(dt);
    }
    function tick(dt) {
        if (mode !== 'race' && mode !== 'demo' || !race) return;
        const inp = mode === 'race' ? input() : {gas: 1, brake: 0, steer: 0};
        acc += dt;
        for (let n = 0; acc >= STEP && n < 7; n++) {
            acc -= STEP;
            race.step(STEP, inp);
            for (const e of race.ev) { V.event(e, race); if (mode === 'race') heard(e); }
            race.ev.length = 0;
            if (mode === 'race' && hints.length && race.t > hints[0][0]) V.caption('Dispatch', hints.shift()[1], C.sky);
        }
        if (acc > STEP) acc = 0;
        V.frame(race, dt, {demo: mode === 'demo', scan: prefs().scan});
        if (mode === 'race') {
            A.rev(race.me, inp.gas, race.over);
            if (race.over) { const f = after, r = race; race.endT = (race.endT || 0) + dt; if (race.endT > (race.mode === 'race' ? 0.6 : 1.8)) { after = null; f(r); } }
        } else if (race.over || race.t > 100) demo();
    }

    /* ================================================================ go */
    async function init() {
        V.init($('screen'));
        if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
        try { const f = new FontFace('Cargo64', R.buildFont().buffer); document.fonts.add(await f.load()); } catch (e) { document.body.classList.add('nofont'); }
        addEventListener('pagehide', save);
        addEventListener('pointerdown', () => { if (A.wake() && A.want) A.play(A.want); });
        addEventListener('keydown', () => { if (A.wake() && A.want) A.play(A.want); });
        requestAnimationFrame(frame);
        boot();
    }
    // for testing from the console: R.debug.run(5) plays five seconds at once
    R.debug = {run(s) { for (let i = 0; i < s * 60; i++) tick(STEP); }, get G() { return G; }, set G(v) { G = v; }, get race() { return race; }, get mode() { return mode; }, hq, finishRace, sideResult, startRace, startSide, seasonEnd, title};
    init();
})();
