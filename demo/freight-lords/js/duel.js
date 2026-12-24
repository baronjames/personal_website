/* The showdown screen: acts out what battle.js says happened, and asks you what to do when it's your go. */
(function () {
    'use strict';
    const FL = window.FL, D = FL.D, R = FL.R, H = FL.HEX, UI = FL.UI, Art = FL.Art, U = D.UNITS, h = UI.h, X = FL.X, G = FL.G, M = FL.M, Du = FL.Duel = {};
    const VW = 460, VH = 264, HZ = 54, HW = 36, RS = 23.5, X0 = 41, Y0 = 88, snd = id => FL.Snd.play(id), wait = ms => FL.Map.wait(ms);
    const ICON = {sleep: 'smoko', fast: 'double', slow: 'holes', chill: 'snow', numb: 'snow', shield: 'hivis', curse: 'fine', bless: 'pep', weak: 'undercut', morale: 'banter'};
    const FXT = {sleep: 'On smoko', fast: 'Double shot: moving further', slow: 'Potholes: half speed', chill: 'Slowed down', numb: 'Freezer burn: less Hustle', shield: 'Hi-vis: 25% less pressure', curse: 'Fine print: always at its worst', bless: 'Pep talk: always at its best', weak: 'Undercut: 6 less Hustle', morale: 'Banter: better morale'};
    let B = null, me = 0, cv, cx, k = 2, V = {}, pops = [], waves = [], birds = [], raf = 0, hot = null, turn = null, auto = false, aim = null, bg = null, ui = {}, deck = [], pick = null, big = null, armed = -1;
    const pos = q => { const p = H.xy(q); return [X0 + p[0] * HW + (p[1] & 1) * HW / 2, Y0 + p[1] * RS]; };
    const liv = s => { const o = B.sides[s].owner; return o >= 0 ? G.S.players[o].livery : 'none'; };
    const dpr = () => devicePixelRatio || 1;

    /* ---------------------------------------------------------------- set the stage */
    const DECK = {1: ['hay', 'rock', 'bush'], 2: ['hay', 'hay', 'rock'], 3: ['redrock', 'mulga', 'dead'], 4: ['termite', 'rock', 'bush'], 5: ['redrock', 'spinifex'], 6: ['bush', 'rock', 'palm'], 7: ['rock', 'dead'], 8: ['rock', 'bush']};
    const layout = function () { const w = innerWidth - 12, hh = innerHeight - (innerHeight < 470 ? 128 : 222); const z = Math.min(w * dpr() / VW, hh * dpr() / VH); k = z >= 3 ? Math.floor(z) : Math.max(0.75, Math.floor(z * 8) / 8); cv.width = Math.round(VW * k); cv.height = Math.round(VH * k); cv.style.width = VW * k / dpr() + 'px'; cv.style.height = VH * k / dpr() + 'px'; };
    const build = function () {
        const el = UI.$('duel'), side = s => { const x = B.sides[s], l = liv(s), pic = x.hero ? UI.portrait(x.hero, Math.max(1, UI.smallK() - (innerWidth < 760 || innerHeight < 620 ? 1 : 0))) : null; ui['cof' + s] = h('span.small'); return h('div.who', {cls: s ? 'r' : ''}, pic, h('div', {style: 'min-width:0'}, h('h3', x.name), h('div.small.mute', [UI.dot(l), x.owner >= 0 ? x.owner === 0 ? 'You' : G.S.players[x.owner].name : 'Locals']), ui['cof' + s])); };
        ui.say = h('div.say', {'aria-live': 'polite'}); ui.queue = h('div.queue'); ui.ctl = h('div.ctl'); ui.round = h('div.center', {style: 'min-width:70px'});
        cv = h('canvas', {'aria-label': 'Showdown'}); cx = cv.getContext('2d');
        el.textContent = '';
        el.append(h('div.top', side(0), ui.round, side(1)), h('div.stage', cv), ui.say, ui.queue, ui.ctl);
        layout();
        cv.onpointermove = e => { if (e.pointerType !== 'touch') point(e, false); };
        cv.onpointerleave = () => { hot = null; armed = -1; UI.untip(); draw(); };
        cv.onpointerup = e => { if (e.button === 2) { const u = B.at(hexAt(e)); if (u) info(u); return; } if (e.button === 0) point(e, true); };
    };
    const hexAt = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VW, y = (e.clientY - r.top) / r.height * VH; let b = -1, bd = 1e9; for (let q = 0; q < H.N; q++) { const p = pos(q), d = Math.hypot(x - p[0], (y - p[1]) * 1.3); if (d < bd) { bd = d; b = q; } } hexAt.x = x; hexAt.y = y; return bd < 24 ? b : -1; };

    /* ---------------------------------------------------------------- drawing */
    const hexPath = q => { const p = pos(q), a = HW / 2 - 0.6, b = 15.4; cx.beginPath(); [[0, -b], [a, -b / 2], [a, b / 2], [0, b], [-a, b / 2], [-a, -b / 2]].forEach((v, i) => cx[i ? 'lineTo' : 'moveTo']((p[0] + v[0]) * k, (p[1] + v[1]) * k)); cx.closePath(); };
    const text = (t, x, y, s, c, line, al) => { cx.font = '700 ' + Math.round(s * dpr()) + 'px Palatino,"Palatino Linotype",Georgia,serif'; cx.textAlign = al || 'center'; cx.textBaseline = 'middle'; if (line) { cx.lineJoin = 'round'; cx.lineWidth = 3.4 * dpr(); cx.strokeStyle = line; cx.strokeText(t, x * k, y * k); } cx.fillStyle = c; cx.fillText(t, x * k, y * k); };
    const spr = (s, x, y) => { if (s) cx.drawImage(s.c, Math.round((x - s.ox)) * k, Math.round((y - s.oy)) * k, s.w * k, s.h * k); };
    const draw = function () {
        if (!B) return;
        const now = performance.now();
        cx.imageSmoothingEnabled = false;
        if (bg) cx.drawImage(bg.c, 0, 0, VW * k, VH * k); else { cx.fillStyle = '#5b5a48'; cx.fillRect(0, 0, VW * k, VH * k); }
        deck.filter(d => d.back).forEach(d => spr(Art.get(d.job, d.a, 9), d.x, d.y));
        const my = turn && !auto;
        for (let q = 0; q < H.N; q++) { if (B.blocks.has(q)) continue; hexPath(q); if (my && !aim && turn.r[q] && q !== turn.u.h) { cx.fillStyle = 'rgba(255,246,214,.2)'; cx.fill(); } cx.lineWidth = Math.max(1, k * 0.5); cx.strokeStyle = 'rgba(20,12,6,.24)'; cx.stroke(); }
        if (my) { hexPath(turn.u.h); cx.lineWidth = k * 1.3; cx.strokeStyle = 'rgba(255,220,110,' + (0.7 + Math.sin(now / 220) * 0.3) + ')'; cx.stroke(); }
        if (hot && my) { if (hot.stand !== undefined && hot.stand !== turn.u.h) { hexPath(hot.stand); cx.fillStyle = 'rgba(255,226,130,.42)'; cx.fill(); } hexPath(hot.h); cx.lineWidth = k * 1.2; cx.strokeStyle = hot.k === 'lean' || hot.k === 'shoot' || hot.k === 'cast' ? '#ff6a48' : hot.k ? '#fff0b8' : 'rgba(255,255,255,.4)'; cx.stroke(); }
        const L = [];
        deck.filter(d => !d.back).forEach(d => L.push({y: d.y - 2, f: () => spr(Art.get(d.job, d.a, 9), d.x, d.y)}));
        Object.values(V).forEach(v => { if (!v.on) return; L.push({y: v.y + (v.lift || 0), f: () => { let x = v.x, y = v.y; if (v.shake && now < v.shake) x += Math.sin(now / 16) * 2; cx.globalAlpha = v.a; if (v.asleep) cx.filter = 'none'; spr(Art.get('duel', {u: v.u, l: liv(v.side), side: v.flip ? 1 - v.side : v.side}, 9), x, y + 7); cx.globalAlpha = 1; }}); });
        L.sort((a, b) => a.y - b.y).forEach(q => q.f());
        // how many, and what's been done to them
        Object.values(V).forEach(v => {
            if (!v.on || v.a < 0.9) return;
            const w = 9 + String(v.n).length * 6, x = v.x + (v.side ? -13 : 13) - w / 2, y = v.y + 7;
            cx.fillStyle = '#140d07'; cx.fillRect((x - 1) * k, (y - 1) * k, (w + 2) * k, 13 * k); const c = UI.livery(liv(v.side)); cx.fillStyle = v.dug ? '#5b4a26' : c.d; cx.fillRect(x * k, y * k, w * k, 11 * k); cx.fillStyle = c.l; cx.fillRect(x * k, y * k, w * k, k);
            text(v.n, x + w / 2, y + 6.2, Math.max(11, 7.4 * k / dpr()), '#fff8e2');
            Object.keys(v.fx).slice(0, 4).forEach((f, i) => { const s = Art.get('icon', {id: ICON[f], l: 'none', s: 0.55}, 6); if (s) spr({c: s.c, w: s.w, h: s.h, ox: s.w / 2, oy: s.h / 2}, v.x - 10 + i * 12, v.y - 22); });
        });
        waves = waves.filter(q => now < q.t1);
        waves.forEach(q => { const f = (now - q.t0) / (q.t1 - q.t0); for (let i = 0; i < 3; i++) { const g = f - i * 0.12; if (g < 0 || g > 1) continue; const x = q.a[0] + (q.b[0] - q.a[0]) * g, y = q.a[1] - 6 + (q.b[1] - q.a[1]) * g, an = Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]); cx.strokeStyle = 'rgba(255,240,170,' + (1 - g * 0.5) + ')'; cx.lineWidth = k * 1.6; cx.beginPath(); cx.arc(x * k, y * k, (5 + g * 5) * k, an - 0.8, an + 0.8); cx.stroke(); } });
        birds = birds.filter(q => now < q.t1);
        birds.forEach(q => { const f = (now - q.t0) / (q.t1 - q.t0), x = q.x + (1 - f) * -150 * q.d + (f > 0.6 ? (f - 0.6) * 260 * q.d : 0), y = q.y - 10 - Math.abs(0.6 - f) * 150; spr(Art.get('duel', {u: q.u || 'magpie', l: 'none', side: q.d > 0 ? 0 : 1}, 9), x, q.dog ? q.y + 8 : y); });
        if (big && now < big.t1) { const s = Art.get('icon', {id: big.icon, l: 'none', s: 3}, 9), f = (now - big.t0) / (big.t1 - big.t0); cx.globalAlpha = Math.min(1, 3 - f * 3); if (s) spr({c: s.c, w: s.w, h: s.h, ox: s.w / 2, oy: s.h / 2}, VW / 2, 118 - f * 12); text(big.text, VW / 2, 158 - f * 12, 22, '#ffe9a8', '#1b0f06'); cx.globalAlpha = 1; }
        pops = pops.filter(q => now < q.t1);
        pops.forEach(q => { if (now < q.t0) return; const f = (now - q.t0) / (q.t1 - q.t0); cx.globalAlpha = Math.min(1, 2.6 - f * 2.6); text(q.t, q.x, q.y - 16 - f * 22, q.s || 17, q.c || '#fff', '#1b0f06'); cx.globalAlpha = 1; });
    };
    const loop = () => { raf = 0; if (!B || UI.$('duel').hidden) return; draw(); raf = requestAnimationFrame(loop); };

    const say = (...t) => { ui.say.textContent = ''; ui.say.append(...t.filter(Boolean)); };
    const pop = (v, t, c, late, s) => { if (UI.opts.speed) { const n = performance.now() + (late || 0) / UI.opts.speed; pops.push({t, x: v.x, y: v.y, c, s, t0: n, t1: n + 1150 / UI.opts.speed}); } };
    const tween = async function (ms, f) { if (!UI.opts.speed) { f(1); return; } const T = ms / UI.opts.speed, t0 = performance.now(); for (;;) { const p = Math.min(1, (performance.now() - t0) / T); f(p); if (p >= 1) return; await new Promise(r => setTimeout(r, 14)); } };
    const nm = (v, n) => (v.side === me ? 'Your ' : 'Their ') + R.low(n === 1 ? U[v.u].name : U[v.u].many);

    /* ---------------------------------------------------------------- acting it out */
    const act = {
        round(e) { ui.round.textContent = ''; ui.round.append(h('div.small.mute', 'Round'), h('b.gold', {style: 'font-size:20px'}, e.n)); },
        async move(e) { const v = V[e.u]; snd('move'); for (let i = 1; i < e.path.length; i++) { const a = pos(e.path[i - 1]), b = pos(e.path[i]); v.flip = e.fast && Math.sign(b[0] - a[0]) !== (v.side ? -1 : 1); await tween(e.fast ? 46 : 78, p => { v.x = a[0] + (b[0] - a[0]) * p; v.y = a[1] + (b[1] - a[1]) * p; }); } v.flip = false; v.h = e.path[e.path.length - 1]; },
        async hit(e) {
            const v = V[e.to], a = e.by >= 0 ? V[e.by] : null;
            if (a && e.ranged) { snd('beep'); waves.push({a: [a.x, a.y], b: [v.x, v.y], t0: performance.now(), t1: performance.now() + 330 / (UI.opts.speed || 99)}); await wait(280); } else if (a) { const dx = v.x - a.x, dy = v.y - a.y, l = Math.hypot(dx, dy) || 1, x = a.x, y = a.y; await tween(95, p => { a.x = x + dx / l * 11 * p; a.y = y + dy / l * 8 * p; }); setTimeout(() => tween(120, p => { a.x = x + dx / l * 11 * (1 - p); a.y = y + dy / l * 8 * (1 - p); }), 0); }
            snd(e.ranged ? 'hit' : e.dmg > 90 ? 'big' : 'hit');
            v.shake = performance.now() + 260 / (UI.opts.speed || 99); v.n = Math.max(0, v.n - e.dead); delete v.fx.sleep;
            pop(v, '−' + e.dmg, e.luck > 0 ? '#ffd23e' : '#ff8a6a', 0, e.luck > 0 ? 22 : 17);
            if (e.luck > 0) pop(v, 'Lucky!', '#ffd23e', 180); if (e.luck < 0) pop(v, 'Not their day', '#c9ba97', 180);
            if (a) say(h('b', nm(a, 1)), ' ' + (e.back ? 'answers back at' : U[a.u].verb) + ' ' + R.low(nm(v, 2)) + ': ' + e.dmg + ' pressure' + (e.dead ? ', ' + e.dead + (e.dead === 1 ? ' goes home.' : ' go home.') : '.'));
            await wait(e.ranged ? 260 : 340);
        },
        async gone(e) { const v = V[e.u]; snd('gone'); pop(v, 'Gone home', '#ffe9a8', 0, 14); v.flip = true; const x = v.x, d = v.side ? 1 : -1; await tween(420, p => { v.x = x + d * p * p * 170; v.a = 1 - p; }); v.on = false; },
        async fx(e) { V[e.u].fx[e.k] = 1; pop(V[e.u], {sleep: 'Smoko', chill: 'Slowed', slow: 'Potholes', weak: 'Undercut', curse: 'Fine print', bless: 'Pep!', shield: 'Hi-vis', fast: 'Zoom', morale: 'Good one'}[e.k] || '', '#bfe2f2', 0, 14); if (e.k === 'sleep') snd('sleep'); await wait(150); },
        async cast(e) { const t = D.TRICKS[e.trick]; say(h('b', e.side === me ? 'You' : B.sides[e.side].name), (e.side === me ? ' call ' : ' calls ') + t.name + '. ', h('span.mute', t.text)); snd(e.trick === 'horn' ? 'horn' : 'cast'); big = {icon: M.iconOf.trick(e.trick), text: t.name, t0: performance.now(), t1: performance.now() + 1000 / (UI.opts.speed || 99)}; cof(); await wait(760); },
        async dodge(e) { pop(V[e.u], 'Didn’t notice', '#fff0b8', 0, 14); await wait(260); },
        async swoop(e) { const v = V[e.to]; snd('swoop'); birds.push({x: v.x, y: v.y, d: v.side ? 1 : -1, t0: performance.now(), t1: performance.now() + 620 / (UI.opts.speed || 99)}); await wait(370); },
        async heal(e) { const v = V[e.u]; v.n += e.back; ['weak', 'curse', 'sleep', 'slow', 'chill', 'numb'].forEach(f => { if (!e.back) delete v.fx[f]; }); snd('heal'); pop(v, e.back ? '+' + e.back + ' back' : e.n ? '+' + e.n : 'Steadied', '#a9e87a'); await wait(320); },
        async skip(e) { const v = V[e.u]; if (e.why === 'sleep') snd('sleep'); pop(v, e.why === 'sleep' ? 'Zzz' : 'Not in the mood', '#c9d8e6', 0, 15); say(h('b', nm(v, 2)), e.why === 'sleep' ? ' are still on smoko.' : ' can’t be bothered.'); await wait(480); },
        async again(e) { snd('again'); pop(V[e.u], 'Again!', '#a9e87a'); say(h('b', nm(V[e.u], 2)), ' are feeling good. They get another go.'); await wait(420); },
        async wait(e) { pop(V[e.u], 'After you', '#fff0b8', 0, 14); await wait(170); },
        async dig(e) { V[e.u].dug = true; pop(V[e.u], 'Standing firm', '#fff0b8', 0, 14); await wait(200); },
        async dog(e) { const v = V[e.to]; snd('dog'); say(h('b', 'The kelpie'), ' has a word with ' + R.low(nm(v, 2)) + ': ' + e.dmg + ' pressure.'); v.shake = performance.now() + 300 / (UI.opts.speed || 99); v.n = Math.max(0, v.n - e.dead); pop(v, 'Woof −' + e.dmg, '#ff8a6a'); await wait(420); },
        end() {}
    };
    const play = async function (ev) { for (const e of ev || []) { if (act[e.t]) await act[e.t](e); } sync(); };
    /* Make sure what's on screen is what's true. */
    const sync = function () { B.units.forEach(u => { const v = V[u.id], p = pos(u.h); v.on = u.n > 0; v.n = u.n; v.h = u.h; v.x = p[0]; v.y = p[1]; v.a = 1; v.flip = false; v.fx = {}; Object.keys(u.fx).forEach(f => { if (ICON[f]) v.fx[f] = 1; }); v.dug = u.dug; }); cof(); queue(); };
    const cof = () => [0, 1].forEach(s => { const x = B.sides[s]; ui['cof' + s].textContent = x.hero && x.eff.tricks.length ? Math.max(0, Math.round(x.coffee)) + ' coffee' : ''; });
    const queue = function () { ui.queue.textContent = ''; const fit = Math.min(18, Math.floor((Math.min(innerWidth, 960) - 20) / 49)); B.queue(fit).forEach((id, i) => { if (id < 0) { ui.queue.append(h('div.gap', '›')); return; } const u = B.units[id]; ui.queue.append(h('div', {cls: (u.side === me ? 'me ' : '') + (i === 0 ? 'now' : ''), tip: () => UI.unitTip(u.u, u.n)}, UI.truck(u.u, liv(u.side), {w: 42, h: 30, k: 1}), h('span', u.n))); }); };

    /* ---------------------------------------------------------------- your go */
    const info = u => { const v = B.speed(u), s = B.sides[u.side], ex = [UI.line('Hustle now', u.a + s.eff.hustle - (u.fx.weak ? 6 : 0) - (u.fx.numb ? 3 : 0)), UI.line('Grit now', u.g + s.eff.grit + (s.guard || 0)), UI.line('Nerve left', (u.hp) + ' of ' + u.max + ' on the front one'), UI.line('Speed now', v), u.d.shots ? UI.line('Horn blasts left', u.shots) : null, UI.line('Morale', UI.sign(B.morale(u)))], w = UI.unitInfo(u.u, u.n, {l: liv(u.side)}); w.body.append(h('hr'), ...ex.filter(Boolean), ...Object.keys(u.fx).filter(f => FXT[f]).map(f => h('div.small.gold', FXT[f] + ' (' + UI.wks(u.fx[f].n).replace('week', 'round') + ')'))); };
    /* What would happen if you clicked there? */
    const look = function (q) {
        if (q < 0) return null;
        const u = turn.u, e = B.at(q);
        if (aim) { const t = D.TRICKS[aim], ok = e && (t.at === 'foe' ? e.side !== me : e.side === me); return ok ? {k: 'cast', h: q, to: e, tip: '<b>' + t.name + '</b> on ' + R.low(R.exact(e.n, e.u))} : {h: q}; }
        if (!e) return turn.r[q] && q !== u.h ? {k: 'move', h: q, tip: null} : {h: q};
        if (e.side === me) return {h: q, tip: UI.unitTip(e.u, e.n)};
        if (B.canShoot(u)) { const p = B.preview(u, e, {ranged: true}); return {k: 'shoot', h: q, to: e, tip: tell('Beep at', e, p) + (H.dist(u.h, e.h) > 6 ? '<br>A long way off: half pressure' : '')}; }
        const c = B.touch(u, e, turn.r);
        if (!c.length) return {h: q, tip: UI.unitTip(e.u, e.n) + '<br><span style="color:#a2331c">Out of reach</span>'};
        const s = c.sort((a, b) => { const p = pos(a), o = pos(b); return Math.hypot(p[0] - hexAt.x, p[1] - hexAt.y) - Math.hypot(o[0] - hexAt.x, o[1] - hexAt.y); })[0], p = B.preview(u, e, {hexes: turn.r[s][0]});
        return {k: 'lean', h: q, to: e, stand: s, tip: tell('Lean on', e, p) + (p.back ? '<br>They’ll answer back for ' + p.back[0] + '–' + p.back[1] : '<br>They won’t answer back')};
    };
    const tell = (w, e, p) => '<b>' + w + ' ' + R.low(R.exact(e.n, e.u)) + '</b><br>' + p.lo + '–' + p.hi + ' pressure: ' + (p.kLo === p.kHi ? p.kLo : p.kLo + '–' + p.kHi) + (p.kHi === 1 && p.kLo === 1 ? ' goes home' : ' go home');
    const point = function (e, click) {
        if (!turn || auto) { if (click) { const u = B.at(hexAt(e)); if (u && e.pointerType !== 'touch') info(u); } return; }
        const q = hexAt(e), was = hot; hot = look(q);
        cv.style.cursor = hot && hot.k ? 'pointer' : 'default';
        const touch = e.pointerType === 'touch';
        if (hot && hot.tip) { if (touch) { const d = document.createElement('div'); d.innerHTML = hot.tip; say(d); } else UI.tipAt(hot.tip, e.clientX, e.clientY); } else if (!touch) UI.untip();
        if (!click || !hot) return;
        // on a touch screen, once to look and once to do it
        if (touch && hot.k && hot.k !== 'move' && !(armed === q && was && was.k === hot.k)) { armed = q; return; }
        armed = -1;
        if (!hot.k) { const u = B.at(q); if (u && !aim) info(u); return; }
        UI.untip();
        if (hot.k === 'cast') { const id = aim, to = hot.to; aim = null; hot = null; pick({k: 'cast', id, to}); return; }
        const a = hot; hot = null; pick(a);
    };
    const choose = u => new Promise(ok => {
        const x = B.sides[me], hero = x.hero && G.S.heroes[x.hero], tricks = x.eff.tricks.filter(t => !D.TRICKS[t].map);
        turn = {u, r: B.reach(u)}; aim = null; hot = null; armed = -1;
        pick = a => { turn = null; pick = null; aim = null; UI.untip(); ui.ctl.textContent = ''; ok(a); };
        const btn = (label, k2, tip, off, go, icon) => h('button.btn', {disabled: off, tip: tip + (k2 ? ' <b>(' + k2 + ')</b>' : ''), onclick: () => { snd('click'); go(); }}, icon ? UI.icon(icon, {w: 24, h: 22, k: UI.smallK()}) : null, label);
        const book = () => { const dlg = UI.open({title: 'Tricks', sub: Math.round(x.coffee) + ' coffee', cls: 'wide', x: true, body: h('div.tricks', tricks.sort((a, b) => D.TRICKS[a].lvl - D.TRICKS[b].lvl).map(id => { const t = D.TRICKS[id], p = t.base ? B.power(me, id) : 0; return h('button.trick', {disabled: !B.canCast(me, id), onclick: () => { snd('click'); dlg.close(); if (t.at === 'foe' || t.at === 'mate') { aim = id; hot = null; say(h('b', t.name + ': '), t.at === 'foe' ? 'who gets it? ' : 'which of yours? ', h('button.link', {onclick: () => { aim = null; prompt(); }}, 'Never mind')); } else pick({k: 'cast', id}); }}, UI.icon(M.iconOf.trick(id), {w: 32, h: 32}), h('div', h('b', t.name), h('span.small.mute', ' · ' + t.cost + ' coffee'), h('div.small', UI.trickText(id, p)))); }))}); };
        const prompt = () => say(h('b', nm(u, u.n)), ': ' + (B.canShoot(u) ? 'tap someone to beep at them, or move.' : 'tap someone to lean on them, or somewhere to go.') + (B.stuck(u) ? ' Something’s got hold of them; they can’t drive off.' : ''));
        const can = hero && B.sides[1 - me].owner !== 0 && !(me === 1 && B.meta.siege);
        ui.ctl.append(...[tricks.length ? btn('Tricks', 'T', x.cast ? 'One a round.' : 'One trick each round.', !!x.cast, book, 'banter') : null, btn('Wait', 'W', 'Let everyone else go first.', u.waited, () => pick({k: 'wait'})), btn('Stand firm', 'S', 'Stay put. +2 Grit and a bit until their next go.', false, () => pick({k: 'dig'})), btn('Auto', 'A', 'Your lot sort it out themselves. Tap again to take over.', false, () => { auto = true; pick({k: 'auto'}); }), btn('Finish it', 'Q', 'Skip to the end, played for you.', false, () => pick({k: 'rush'})), can ? btn('Leave…', '', 'Pay up, or give up.', false, async () => { const P = G.S.players[0], left = B.left(me).army, c = Math.round((R.rawPower(left) * 11 + 150) / 50) * 50, home = R.cities(G.S, 0).length > 0, a = await UI.ask('Leave the showdown?', 'You can pay them to forget about it, or walk away from the trucks.', [{label: 'Settle up', note: R.money(c) + '. Keep what’s left, back to your nearest depot', off: P.res.cash < c || !home, v: 'settle'}, {label: 'Give up', note: X.first(hero.id) + ' goes home and keeps the gear. The trucks are gone', v: 'giveup'}, {label: 'Stay', main: true}], {cls: 'choice', x: true}); if (a) pick({k: a, c}); }) : null].filter(Boolean));
        prompt(); queue();
        Du.keys = {t: () => tricks.length && !x.cast && book(), w: () => !u.waited && pick({k: 'wait'}), s: () => pick({k: 'dig'}), a: () => { auto = true; pick({k: 'auto'}); }, q: () => pick({k: 'rush'}), Escape: () => { if (aim) { aim = null; prompt(); } }};
    });
    window.addEventListener('keydown', e => { if (!B || UI.stack.length || UI.$('duel').hidden) return; if (auto && !turn) { if (e.key === 'a') auto = false; return; } const f = turn && Du.keys && (Du.keys[e.key] || Du.keys[e.key.toLowerCase()]); if (f) { e.preventDefault(); f(); } });

    /* Play a showdown on screen. human: which side you are. Resolves with 'over', 'settle' or 'giveup'. */
    Du.play = async function (battle, human, o) {
        const S = G.S, m = battle.meta, k0 = battle.terrain;
        B = battle; me = human; auto = false; turn = null; V = {}; pops = []; waves = []; birds = []; big = null; bg = null; hot = null;
        B.units.forEach(u => { const p = pos(u.h); V[u.id] = {id: u.id, u: u.u, side: u.side, n: u.n0, h: u.h, x: p[0], y: p[1], a: 1, on: true, fx: {}}; });
        const list = DECK[k0] || DECK[1], siege = m.siege || !!m.place;
        deck = [...B.blocks].map(q => { const p = pos(q), n = FL.hash2(q, m.t); return siege ? {job: 'obj', a: {id: 'chest', l: 'none', s: 1.7}, x: p[0], y: p[1] + 6} : {job: 'deco', a: {id: list[Math.floor(n * list.length)], s: 1.9}, x: p[0], y: p[1] + 6}; });
        if (siege && W2(m.place)) deck.push({back: true, job: 'depot', a: {id: 'ware1', l: liv(1), s: 1.1}, x: 382, y: HZ + 24});
        const time = ['day', 'day', 'dawn', 'day', 'dusk', 'heat'][(S.week + m.t) % 6];
        Art.load('field', {k: k0, w: VW, h: VH, hz: HZ, seed: m.t % 17, time: D.MONTHS[S.month].wet && k0 > 3 ? 'storm' : time}, 12, {once: true}).then(s => { bg = s; draw(); });
        UI.$('game').hidden = true; UI.$('duel').hidden = false;
        build(); sync(); FL.Snd.music('duel'); snd('horn');
        if (!raf) raf = requestAnimationFrame(loop);
        say(o && o.say || 'Everyone’s out of the cab. Nobody’s shouting yet.');
        await wait(700);
        await play(B.start);
        let how = 'over';
        const pace = UI.opts.speed;
        for (let g = 0; g < 4000 && !B.over; g++) {
            await play(B.ready());
            if (B.over) break;
            const u = B.current();
            queue();
            if (u.side === me && !auto) {
                const a = await choose(u);
                if (a.k === 'rush') { B.runOut(); sync(); break; }
                if (a.k === 'settle' || a.k === 'giveup') { how = a.k; break; }
                if (a.k === 'auto') controls();
                const ev = a.k === 'cast' ? B.cast(me, a.id, a.to) : a.k === 'move' ? B.move(u, a.h) : a.k === 'shoot' ? B.shoot(u, a.to) : a.k === 'lean' ? B.lean(u, a.to, a.stand) : a.k === 'wait' ? B.wait(u) : a.k === 'dig' ? B.dig(u) : a.k === 'auto' ? B.act() : null;
                if (ev) await play(ev); else snd('no');
            } else { await wait(u.side === me ? 60 : 160); await play(B.act()); }
            if (!UI.opts.speed && g % 6 === 5) await new Promise(r => setTimeout(r, 0));
        }
        await wait(how === 'over' ? 650 : 100);
        UI.untip(); UI.$('duel').hidden = true; UI.$('game').hidden = false;
        B = null; UI.opts.speed = pace;
        FL.Map.size(); FL.Snd.music('road');
        return how;
    };
    const W2 = p => !!p && !!FL.W.byId[p] && FL.W.byId[p].city;
    /* While your lot are sorting it out themselves. */
    const controls = function () { ui.ctl.textContent = ''; ui.ctl.append(h('button.btn', {onclick: () => { auto = false; ui.ctl.textContent = ''; snd('click'); }}, 'Take over'), h('button.btn', {onclick: () => { UI.opts.speed = UI.opts.speed ? 0 : 1; snd('click'); }}, 'Hurry up')); };
    addEventListener('resize', () => { if (B && cv) { layout(); draw(); } });
    /* For looking at it without a mouse. */
    Du.peek = () => ({B, me, turn, pick, V, pos});
})();
