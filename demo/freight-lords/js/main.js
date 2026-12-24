/* The front gate: title screen, new games, saves, and turning the lights on. */
(function () {
    'use strict';
    const FL = window.FL, D = FL.D, W = FL.W, R = FL.R, UI = FL.UI, Art = FL.Art, h = UI.h, X = FL.X, G = FL.G, Main = FL.Main = {};
    const KEY = 'cargooffice.freight-lords', $ = UI.$, snd = id => FL.Snd.play(id);
    const read = k => { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(KEY + k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { return false; } };

    /* ---------------------------------------------------------------- keeping things */
    Main.keepOpts = () => write('.opts', UI.opts);
    const SLOTS = ['auto', 's1', 's2', 's3', 's4', 's5'];
    Main.save = function (slot) {
        const S = G.S;
        if (!S) return false;
        // a finished game has nothing to go back to
        if (S.done && slot === 'auto') { try { localStorage.removeItem(KEY + '.auto'); } catch (e) { /* never mind */ } return false; }
        const me = S.players[0], ok = write('.' + slot, JSON.stringify({m: {name: me.name, l: me.livery, week: S.week, scen: S.scen, level: S.level, share: Math.round(R.share(S, 0)), at: Date.now(), d: (S.players[0].drivers[0] || null)}, s: FL.pack(S)}));
        if (!ok && slot !== 'auto') FL.Game.note('There’s no room left to save. Your browser is out of shelf space.', 'bad'); else if (!ok && !Main.warned) { Main.warned = 1; FL.Game.note('This browser isn’t letting the game save. Keep the tab open.', 'bad'); }
        return ok;
    };
    const peek = slot => { const q = read('.' + slot); return q && q.m && q.s ? q : null; };
    Main.load = async function (slot) { const q = peek(slot); if (!q) return false; let S; try { S = FL.unpack(q.s); } catch (e) { UI.say('That save won’t open', 'It might be from a different version, or it might be from a different universe.'); return false; } await enter(S, false); return true; };
    const when = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 1440 ? Math.round(m / 60) + ' hours ago' : new Date(t).toLocaleDateString('en-AU', {day: 'numeric', month: 'long'}); };
    Main.slots = async function (saving) {
        const dlg = UI.open({title: saving ? 'Save' : 'Load', cls: 'mid', x: true, buttons: [{label: 'Never mind'}]});
        const draw = () => dlg.set(SLOTS.filter(s => !saving || s !== 'auto').map((s, i) => { const q = peek(s), m = q && q.m; return h('div.row', {style: 'margin-bottom:6px'}, h('button.docket.grow', {disabled: !saving && !q, onclick: async () => { if (saving) { if (q && !(await UI.ask('Save over this one?', m.name + ', week ' + m.week + '.', [{label: 'Save over it', v: 1, main: true}, {label: 'Go back'}], {x: true}))) return; if (Main.save(s)) { snd('door'); FL.Game.note('Saved.', 'good'); } dlg.close(); } else { snd('door'); dlg.close(); UI.stack.slice().forEach(w => w.close()); Main.load(s); } }}, q ? [h('div.row', UI.dot(m.l), h('b.grow', m.name), h('span.small.mute', when(m.at))), h('div.small.mute', (s === 'auto' ? 'Autosave · ' : '') + (D.SCENARIOS[m.scen] || {name: '?'}).name + ' · week ' + m.week + ' · ' + m.share + '% of the market')] : h('span.mute', s === 'auto' ? 'No autosave' : 'Empty')), q && s !== 'auto' ? h('button.btn.sm', {'aria-label': 'Delete this save', onclick: async () => { if (await UI.ask('Delete this save?', m.name + ', week ' + m.week + '. There’s no getting it back.', [{label: 'Delete it', v: 1}, {label: 'Keep it', main: true}], {x: true})) { localStorage.removeItem(KEY + '.' + s); draw(); } }}, 'Delete') : null); }));
        draw();
        return dlg.done;
    };
    Main.fame = function (q) { const l = (read('.fame') || []).concat(Object.assign({at: Date.now()}, q)).sort((a, b) => b.n - a.n).slice(0, 12); write('.fame', l); };
    const hall = () => { const l = read('.fame') || []; return UI.open({title: 'Hall of fame', cls: 'wide', x: true, buttons: [{label: 'Done', main: true}], body: l.length ? h('table', h('tr', h('th.r', 'Score'), h('th', 'Company'), h('th', 'Remembered as'), h('th.hidephone', 'Game')), l.map(q => h('tr', h('td.r', h('b.gold', q.n)), h('td', q.name, h('div.small.mute', (q.win ? 'Won' : 'Lost') + ' in week ' + q.week)), h('td', q.title), h('td.small.hidephone', (D.SCENARIOS[q.scen] || {name: ''}).name + ', ' + (D.LEVELS[q.level] || {name: ''}).name.toLowerCase())))) : h('p.lead', 'Nobody yet. The plaque’s been ordered.')}).done; };

    /* ---------------------------------------------------------------- the open road, behind the title */
    let bg = null, raf = 0;
    const scenery = function () {
        const c = bg = h('canvas.bg', {'aria-hidden': 'true'}), g = c.getContext('2d');
        let w = 0, hh = 0, k = 3, back = null, last = 0, x = 0, things = [], next = 60, n = 0, road = null, truck = null;
        const size = () => { const d = devicePixelRatio || 1; k = Math.max(2, Math.round(d * 2.2)); w = Math.ceil(innerWidth * d / k); hh = Math.ceil(innerHeight * d / k); c.width = w; c.height = hh; road = null; g.imageSmoothingEnabled = false; const W2 = Math.ceil(w / 32) * 32, H2 = Math.ceil(hh / 32) * 32; Art.load('field', {k: 3, w: W2, h: H2, hz: Math.round(hh * 0.5), seed: 6, time: 'dusk'}, 30, {once: true}).then(s => { back = s; }); };
        const BIGS = D.BIG.map(b => b.id), PLAIN = ['mulga', 'spinifex', 'bush', 'dead', 'redrock', 'mulga', 'spinifex', 'termite', 'mulga'];
        const add = X2 => { const r = FL.hash2(n, 3), far = FL.hash2(n, 8) < 0.62, big = n % 13 === 9; n++; things.push(big ? {job: 'big', a: {id: BIGS[(n / 13 | 0) * 3 % BIGS.length], s: 2.6}, x: X2, t: 0.7, v: 0.55} : far ? {job: 'deco', a: {id: PLAIN[Math.floor(r * PLAIN.length)], s: 1.6}, x: X2, t: 0.3 + r * 0.33, v: 0.4 + r * 0.16} : {job: 'deco', a: {id: PLAIN[Math.floor(r * PLAIN.length)], s: 3.4}, x: X2, t: 0.44 + r * 0.62, v: 1.35, front: true}); };
        /* The road is built to fit the truck: two lanes, and it keeps left like everybody else, which from here is the far one.
         * A truck's picture hangs off the middle of its axles, so y is the middle of that lane. */
        const survey = () => {
            const u = w / (innerWidth || 1), menu = $('title').querySelector('.menu').getBoundingClientRect(), y1 = Math.round(hh * 0.92), LONG = 73, tenth = v => Math.floor(v * 10 + 0.01) / 10;
            const plan = s => { const lane = Math.round(s * 11), edge = Math.round(s * 1.5), y0 = y1 - 2 * (lane + edge); return {s, lane, edge, hz: Math.round(hh * 0.5), y0, y1, y: y0 + edge + (lane >> 1), x: w * 0.42, sway: w * 0.05}; };
            const hidden = r => r.y - r.s * 21 < menu.bottom * u + 5;
            let r = plan(tenth(Math.max(1.6, Math.min(2.6, w / 190))));
            if (!hidden(r)) return r;
            // it would be behind the menu. On a wide screen it can drive along beside it instead
            const room = menu.left * u, s = Math.min(r.s, tenth((room - 8) / LONG));
            if (s >= 1.2) { r = plan(s); r.x = room / 2; r.sway = Math.min(r.sway, (room - s * LONG) / 2 - 2); return r; }
            // and on a small one it can be a smaller truck
            while (hidden(r) && r.s > 1.2) r = plan(tenth(r.s - 0.1));
            return r;
        };
        const spr = (s, X2, y) => { if (s) g.drawImage(s.c, Math.round(X2 - s.ox), Math.round(y - s.oy)); };
        const draw = now => {
            raf = 0;
            if ($('title').hidden || !c.isConnected) return;
            const dt = Math.min(60, now - last || 16); last = now;
            const v = 0.11; x += dt * v;
            if (x > next) { next += 26 + FL.hash2(n, 5) * 34; add(w + 90); }
            if (!road) road = survey();
            const {s, lane, edge, hz, y0, y1} = road;
            if (back) g.drawImage(back.c, 0, 0); else { g.fillStyle = '#5a3350'; g.fillRect(0, 0, w, hh); }
            things.forEach(t => { t.x -= dt * v * t.v; }); things = things.filter(t => t.x > -160);
            things.filter(t => !t.front).sort((a, b) => a.t - b.t).forEach(t => spr(Art.get(t.job, t.a, 12), t.x, hz + (y0 - hz) * t.t));
            // the highway
            g.fillStyle = '#6b4a3c'; g.fillRect(0, y0 - 3, w, y1 - y0 + 6); g.fillStyle = '#4a464e'; g.fillRect(0, y0, w, y1 - y0); g.fillStyle = '#3d3a43'; for (let i = 0; i < 40; i++) g.fillRect(((i * 97 - x) % (w + 40) + w + 40) % (w + 40) - 20, y0 + 3 + (i * 31) % (y1 - y0 - 5), 5, 1);
            g.fillStyle = '#d8cfae'; g.fillRect(0, y0 + edge - 1, w, 1); g.fillRect(0, y1 - edge, w, 1); for (let i = -1; i * 34 < w + 34; i++) g.fillRect(Math.round(i * 34 - x % 34), y0 + edge + lane - 1, 18, 2);
            // the fleet, or as much of it as fits. The wheels stay on the road; the rest of it rides over the bumps
            truck = Art.get('parked', {u: 'bdub', l: 'green', yaw: 0, s}, 28) || truck;
            if (truck) {
                const cx = Math.round(road.x + Math.sin(now / 5200) * road.sway), X2 = cx - truck.ox, Y2 = road.y - truck.oy, cut = truck.oy - Math.round(s * 1.6), bob = Math.sin(now / 90) > 0.4 ? 1 : 0;
                g.drawImage(truck.c, 0, cut, truck.w, truck.h - cut, X2, Y2 + cut, truck.w, truck.h - cut);
                g.drawImage(truck.c, 0, 0, truck.w, cut + bob, X2, Y2 - bob, truck.w, cut + bob);
                // headlights, down onto the lane ahead
                const lx = cx + s * 35, end = lx + s * 46, L = g.createLinearGradient(lx, 0, end, 0);
                L.addColorStop(0, 'rgba(255,232,160,.5)'); L.addColorStop(1, 'rgba(255,232,160,0)'); g.fillStyle = L;
                g.beginPath(); g.moveTo(lx, road.y - s * 6); g.lineTo(end, road.y - lane * 0.5); g.lineTo(end, road.y + lane * 0.5); g.lineTo(lx, road.y - s * 2.4); g.fill();
            }
            things.filter(q => q.front).forEach(q => spr(Art.get(q.job, q.a, 12), q.x, y1 + (hh - y1) * q.t));
            raf = requestAnimationFrame(draw);
        };
        size(); for (let i = 0; i < 14; i++) add(i * w / 13);
        addEventListener('resize', () => { if (c.isConnected) size(); });
        scenery.go = () => { road = null; if (!raf) raf = requestAnimationFrame(draw); };
        return c;
    };

    /* ---------------------------------------------------------------- the title */
    Main.title = function () {
        G.S = null; UI.stack.slice().forEach(w => w.close()); UI.skin('green');
        $('game').hidden = true; $('duel').hidden = true;
        const T = $('title'), auto = peek('auto'), btn = (label, go, cls, note) => h('button.btn', {cls, onclick: () => { snd('click'); go(); }}, h('span', label, note ? h('small', note) : null));
        T.hidden = false; T.textContent = '';
        T.append(bg || scenery(), h('div.stack', h('div.logo', h('span', 'CargoOffice presents'), h('h1', 'Freight Lords')), h('div.menu', auto ? btn('Continue', () => Main.load('auto'), 'main', auto.m.name + ', week ' + auto.m.week) : null, btn('New game', Main.setup, auto ? '' : 'main'), btn('Load a game', () => Main.slots(false)), btn('Hall of fame', hall), btn('How to play', X.howto), btn('Settings', X.settings)), h('div.foot', 'A turn-based argument about who gets to drive to Adelaide. ', h('a', {href: '../', style: 'color:#ffe08a'}, 'All games'))));
        scenery.go(); FL.Snd.music('title');
    };

    const NAMES = ['Universal Freight', 'Long Paddock Freight', 'Nearly There Logistics', 'Wide Load & Daughters', 'Straight Through Transport', 'The Other Freight Company', 'Two Trucks and a Dream', 'Smoko Express', 'Back of Bourke Haulage', 'Reasonably Quick Couriers', 'Left at Lights Logistics', 'Dock 3 Transport'];
    const START = ['shaz', 'priya', 'tone', 'waz', 'davo', 'merle', 'norm', 'huong', 'raj', 'nugget', 'rosa', 'kofi', 'cheryl', 'macca', 'trish', 'banjo'];
    /* Setting up a new game. */
    Main.setup = function () {
        const o = Object.assign({scen: 'dream', company: NAMES[0], livery: 'green', style: 'family', driver: 'shaz', level: null, home: null}, read('.last'));
        if (!D.SCENARIOS[o.scen]) o.scen = 'dream';
        const dlg = UI.open({title: 'New game', cls: 'full', x: true, nofocus: true});
        const name = h('input', {type: 'text', maxlength: 34, value: o.company, 'aria-label': 'Company name', oninput: () => { o.company = name.value; }});
        const draw = function () {
            const Q = D.SCENARIOS[o.scen], taken = Q.rivals.map(r => D.RIVALS[r].livery), level = o.level === null ? Q.level : o.level;
            if (taken.includes(o.livery)) o.livery = D.LIVERY.find(l => !taken.includes(l.id)).id;
            if (Q.fixed || !Q.start.includes(o.home)) o.home = Q.home;
            const homes = Q.fixed ? [Q.home] : Q.start, dr = D.DRIVERS[Q.hero || o.driver];
            dlg.set(h('div.setup', h('div.scen', Object.keys(D.SCENARIOS).map(k => { const q = D.SCENARIOS[k]; return h('button.btn', {cls: k === o.scen ? 'on' : 'quiet', onclick: () => { snd('click'); o.scen = k; o.level = null; o.home = null; draw(); }}, h('span', q.name, h('small', q.size + ', ' + D.LEVELS[q.level].name.toLowerCase()))); }),
                h('div', {style: 'margin-top:6px'}, h('div.lab', 'How hard?'), h('div.col', {style: 'gap:3px'}, D.LEVELS.map((l, i) => h('button.btn.sm', {cls: i === level ? 'on' : 'quiet', style: 'justify-content:flex-start;text-align:left', onclick: () => { snd('click'); o.level = i; draw(); }}, h('span', l.name, i === level ? h('small', l.joke) : null)))))),
                h('div.col', h('div.paper', h('p.lead', Q.text), h('p', {style: 'margin-top:5px'}, h('b', Q.goal)), h('div.row.wrap', {style: 'gap:4px 14px;margin-top:6px'}, Q.rivals.map(r => h('span.small', UI.dot(D.RIVALS[r].livery), D.RIVALS[r].name)))),
                    h('div', {style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px'},
                        h('div', h('div.lab', 'Company'), h('div.row', name, h('button.btn.sm', {tip: 'Another name', 'aria-label': 'Another name', onclick: () => { const i = NAMES.indexOf(o.company); o.company = name.value = NAMES[(i + 1) % NAMES.length]; snd('page'); }}, 'Another')), h('div.lab', {style: 'margin-top:9px'}, 'Colours'), h('div.swatches', D.LIVERY.map(l => h('button.swatch', {cls: l.id === o.livery ? 'on' : '', disabled: taken.includes(l.id), style: 'background:linear-gradient(135deg,' + l.c + ' 58%,' + l.l + ' 58%)', 'aria-label': l.name, tip: taken.includes(l.id) ? l.name + '. Taken.' : l.name, onclick: () => { snd('click'); o.livery = l.id; UI.skin(l.id); draw(); }}))), h('div.lab', {style: 'margin-top:9px'}, 'Home'), h('div.tabs', homes.map(c => h('button.btn', {cls: c === o.home ? 'on' : 'quiet', tip: D.CITIES[c].line, onclick: () => { snd('click'); o.home = c; draw(); }}, D.CITIES[c].name)))),
                        h('div', h('div.lab', 'What sort of outfit are you?'), h('div.col', {style: 'gap:3px'}, Object.keys(D.STYLES).map(s => h('button.btn.sm', {cls: s === o.style ? 'on' : 'quiet', style: 'justify-content:flex-start;text-align:left', onclick: () => { snd('click'); o.style = s; draw(); }}, h('span', D.STYLES[s].name, s === o.style ? h('small', D.STYLES[s].text) : null)))))),
                    h('div', h('div.lab', Q.hero ? 'Your driver' : 'Your first driver'), h('div.row', {style: 'align-items:flex-start;gap:12px'}, h('div.people.grow', (Q.hero ? [Q.hero] : START).map(id => h('button.person', {cls: id === (Q.hero || o.driver) ? 'on' : '', onclick: () => { snd('click'); o.driver = id; draw(); }}, UI.face(id, {k: UI.smallK()}), X.first(id))))), h('div.plate', {style: 'margin-top:7px'}, h('b.gold', dr.name), dr.nick === dr.name ? '' : h('i.mute', ' “' + dr.nick + '”'), ', ' + D.CLASSES[dr.cls].name.toLowerCase() + ', level ' + dr.lvl + '. ', h('i', dr.bio), h('div.small', {style: 'margin-top:3px'}, 'Known for ' + X.specText(Q.hero || o.driver) + '. '), h('div.small.mute', dr.traits.map(t => D.TRAITS[t].name + ': ' + D.TRAITS[t].text).join(' ')))))));
            dlg.foot([{label: 'Open the gates', main: true, snd: 'horn', go: () => { o.company = name.value.trim() || 'The Unnamed Freight Company'; write('.last', o); dlg.close('go'); Main.begin(o); }}, {label: 'Back', v: null}]);
        };
        UI.skin(o.livery); draw();
        return dlg.done.then(v => { if (v !== 'go' && !G.S) UI.skin('green'); });
    };
    Main.begin = o => { const Q = D.SCENARIOS[o.scen], S = FL.newGame({scen: o.scen, level: o.level === null ? undefined : o.level, home: Q.fixed ? undefined : o.home, style: o.style, livery: o.livery, company: o.company, driver: o.driver, seed: o.seed}); return enter(S, true); };
    const LOADING = ['Unfolding the atlas', 'Refolding the atlas, wrongly', 'Counting the pallets', 'Recounting the pallets', 'Asking Barry', 'Warming up the glow plugs', 'Letting the dog in', 'Letting the dog out'];
    const enter = async function (S, fresh) {
        const bar = h('i', {style: 'width:3%'}), txt = h('p.center', LOADING[0]), dlg = UI.open({title: 'Opening the gates', body: [h('div.meter', {style: 'height:16px;width:260px;max-width:100%'}, bar), txt]});
        let i = 0; const T = setInterval(() => { txt.textContent = LOADING[++i % LOADING.length]; }, 900);
        UI.skin(S.players[0].livery);
        try { await FL.Map.load(S, p => { bar.style.width = 3 + p * 97 + '%'; }); } finally { clearInterval(T); }
        // have the first few pictures ready before the curtain goes up
        S.players[0].drivers.forEach(id => Art.load('face', {id}, 60));
        dlg.close();
        await FL.Game.start(S, fresh);
    };

    /* ---------------------------------------------------------------- lights */
    const boot = function () {
        Object.assign(UI.opts, read('.opts'));
        UI.skin('green');
        W.build();
        Art.start();
        FL.Map.init();
        Main.title();
        // get on with the big picture while they're reading the menu
        setTimeout(() => { Art.load('prep', null, 2, {stay: true}); Art.load('paper', null, 1); START.slice(0, 6).forEach((id, i) => Art.load('face', {id}, 4 - i * 0.1)); }, 300);
        const keep = () => { if (G.S && !FL.Game.busy() && !UI.$('game').hidden) Main.save('auto'); };
        document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
        window.addEventListener('pagehide', keep);
    };
    window.addEventListener('error', e => { console.error('Freight Lords:', e.message, e.filename + ':' + e.lineno); });
    window.addEventListener('unhandledrejection', e => { console.error('Freight Lords:', e.reason && e.reason.stack || e.reason); });
    /* For testing: let the computer drive for a while. */
    Main.auto = async function (weeks) { const S = G.S; S.players[0].bot = true; for (let i = 0; i < weeks && !S.done; i++) { FL.AI.play(S, 0); let r = R.endTurn(S); while (r === 'next' && !S.done) { FL.AI.play(S, S.turn); r = R.endTurn(S); } S.pending = []; } S.players[0].bot = false; G.sel = S.players[0].drivers[0] || null; FL.Map.sync(); FL.Game.refresh(); return S.week + ' ' + (S.done ? S.done.why : ''); };
    boot();
})();
